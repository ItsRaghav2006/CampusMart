import hmac
import json
import os
import re
import time
import uuid
from contextlib import asynccontextmanager
from threading import RLock
from typing import Literal

from engine import ROOT, VERSION, Encoder, Index
from fastapi import Depends, FastAPI, Header, HTTPException
from inference_timing import durations
from pydantic import BaseModel, Field

lock = RLock()


@asynccontextmanager
async def lifespan(app):
    if len(os.environ.get("DISCOVERY_TOKEN", "")) < 32:
        raise RuntimeError("Set DISCOVERY_TOKEN to a private random value")
    mix = [
        float(n)
        for n in os.getenv("DISCOVERY_PREFERENCE_WEIGHTS", "0.8,0.15,0.05").split(",")
    ]
    if len(mix) != 3 or not all(0 <= n <= 1 for n in mix) or not sum(mix):
        raise ValueError("Invalid preference weights")
    app.state.mix = tuple(n / sum(mix) for n in mix)
    app.state.index = Index(
        os.getenv("DISCOVERY_DB", ROOT / ".local/catalog.sqlite"), Encoder()
    )
    try:
        yield
    finally:
        app.state.close_visual_index()
        app.state.index.db.close()


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None)


@app.middleware("http")
async def access_log(request, call_next):
    supplied = request.headers.get("X-Request-Id", "")
    rid = supplied if re.fullmatch(r"[a-fA-F0-9-]{36}", supplied) else str(uuid.uuid4())
    started = time.monotonic()
    samples = []
    token = durations.set(samples)
    try:
        response = await call_next(request)
    finally:
        durations.reset(token)
    if samples:
        response.headers["Server-Timing"] = f"onnx;dur={sum(samples) * 1000:.3f}"
    response.headers["X-Request-Id"] = rid
    print(json.dumps({"service": "ai", "level": "info", "timestamp": time.time(),
                      "route": getattr(request.scope.get("route"), "path", "unmatched"),
                      "status": response.status_code, "requestId": rid,
                      "durationMs": round(1000 * (time.monotonic() - started))}), flush=True)
    return response


def auth(authorization: str = Header(default="")):
    if not hmac.compare_digest(
        authorization.encode(), ("Bearer " + os.environ["DISCOVERY_TOKEN"]).encode()
    ):
        raise HTTPException(403)


class Listing(BaseModel):
    id: str = Field(pattern="^[a-f0-9]{24}$")
    title: str = Field(max_length=250)
    description: str = Field(max_length=4000)
    category: str = Field(max_length=120)
    price: float = Field(ge=0)
    condition: str
    available: bool


class Query(BaseModel):
    q: str = Field(min_length=1, max_length=100)
    mode: Literal["lexical", "semantic", "hybrid"] = "lexical"
    category: str = ""
    condition: str = ""
    min_price: float = 0
    max_price: float = 1e10
    limit: int = Field(default=200, ge=1, le=1000)


class Preferences(BaseModel):
    signals: dict[str, float] = Field(max_length=100)
    popular: dict[str, float] = Field(max_length=1000)


@app.get("/health/live")
def live():
    return {"status": "ok"}


@app.get("/health", dependencies=[Depends(auth)])
def health():
    return {"ready": True, "version": VERSION, "items": len(app.state.index.docs)}


@app.post("/sync", dependencies=[Depends(auth)])
def sync(rows: list[Listing]):
    with lock:
        return {"embedded": app.state.index.sync([r.model_dump() for r in rows])}


@app.post("/search", dependencies=[Depends(auth)])
def search(q: Query):
    with lock:
        return app.state.index.search(
            q.q,
            q.mode,
            lambda d: (
                d["available"]
                and (not q.category or d["category"] == q.category)
                and (not q.condition or d["condition"] == q.condition)
                and q.min_price <= d["price"] <= q.max_price
            ),
            q.limit,
            fusion_k=max(1, int(os.getenv("DISCOVERY_RRF_K", "60"))),
        )


@app.post("/recommend", dependencies=[Depends(auth)])
def recommend(p: Preferences):
    with lock:
        if p.signals and not any(d["id"] in p.signals for d in app.state.index.docs):
            return []
        return app.state.index.recommend(p.signals, p.popular, 100, app.state.mix)


from vision import mount

mount(app,[Depends(auth)],ROOT / ".local/catalog.sqlite")
