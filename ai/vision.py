"""Optional CPU-only image search. Only validated image bytes enter the encoder."""

import base64
import io
import os
import sqlite3
from pathlib import Path
from threading import RLock

import numpy as np
import onnxruntime as ort
from fastapi import HTTPException
from inference_timing import measure_inference
from PIL import Image
from pydantic import BaseModel, Field

REV = "c2bb04a51fab207c420665f1946016107bffc701"
MODEL = Path(__file__).resolve().parent / ".local/vision/model.onnx"


class ImageEncoder:
    def __init__(self, model=MODEL):
        opts = ort.SessionOptions()
        opts.intra_op_num_threads = 2
        self.session = ort.InferenceSession(
            str(model), opts, providers=["CPUExecutionProvider"]
        )

    def encode(self, data):
        with Image.open(io.BytesIO(data)) as image:
            if (
                image.format not in {"PNG", "JPEG", "WEBP"}
                or image.width * image.height > 16000000
                or getattr(image, "n_frames", 1) != 1
            ):
                raise ValueError("Invalid image")
            image = image.convert("RGB")
            w, h = image.size
            if max(w, h) / min(w, h) > 32:
                raise ValueError("Unsupported aspect ratio")
            image = image.resize(
                (round(256 * w / min(w, h)), round(256 * h / min(w, h))),
                Image.Resampling.BICUBIC,
            )
            x = (image.width - 224) // 2
            y = (image.height - 224) // 2
            rgb = (
                np.asarray(image.crop((x, y, x + 224, y + 224)), dtype=np.float32) / 255
            )
        norm = (rgb - np.array([0.485, 0.456, 0.406], dtype=np.float32)) / np.array(
            [0.229, 0.224, 0.225], dtype=np.float32
        )
        with measure_inference():
            cls = self.session.run(None, {"pixel_values": norm.transpose(2, 0, 1)[None]})[0][0, 0]
        return cls / max(np.linalg.norm(cls), 1e-9)


class Entry(BaseModel):
    id: str = Field(pattern="^[a-f0-9]{24}$")
    image: str = Field(max_length=100)
    category: str
    price: float = Field(ge=0)


class Upload(BaseModel):
    entry: Entry
    data: str = Field(max_length=5000000)


class Query(BaseModel):
    data: str = Field(max_length=5000000)
    category: str = ""
    max_price: float = Field(default=1e10, ge=0)


class ImageIndex:
    def __init__(self, db):
        self.encoder = ImageEncoder()
        self.db = sqlite3.connect(db, check_same_thread=False)
        self.db.execute(
            "CREATE TABLE IF NOT EXISTS vision(id TEXT PRIMARY KEY, image TEXT, category TEXT, price REAL, revision TEXT, vector BLOB)"
        )

    def reconcile(self, rows):
        current = {
            r[0]: r[1:] for r in self.db.execute("SELECT id,image,revision FROM vision")
        }
        needed = []
        with self.db:
            for row in rows:
                if current.pop(row.id, None) != (row.image, REV):
                    self.db.execute("DELETE FROM vision WHERE id=?", (row.id,))
                    needed.append(row.id)
                else:
                    self.db.execute(
                        "UPDATE vision SET category=?,price=? WHERE id=?",
                        (row.category, row.price, row.id),
                    )
            self.db.executemany(
                "DELETE FROM vision WHERE id=?", [(i,) for i in current]
            )
        return needed

    def put(self, row, data):
        vec = self.encoder.encode(data)
        with self.db:
            self.db.execute(
                "INSERT OR REPLACE INTO vision VALUES (?,?,?,?,?,?)",
                (row.id, row.image, row.category, row.price, REV, vec.tobytes()),
            )

    def query(self, data, category="", max_price=1e10):
        query = self.encoder.encode(data)
        rows = self.db.execute(
            "SELECT id,image,vector FROM vision WHERE revision=? AND price<=? AND (?='' OR category=?)",
            (REV, max_price, category, category),
        )
        scores = [
            (float(query @ np.frombuffer(v, dtype=np.float32)), i, name)
            for i, name, v in rows
        ]
        return [
            {"id": i, "image": name, "score": score}
            for score, i, name in sorted(scores, key=lambda r: (-r[0], r[1]))[:100]
        ]


def mount(app, dependencies, default_db):
    lock = RLock()
    index = None

    def get():
        nonlocal index
        if index is None:
            try:
                index = ImageIndex(os.getenv("DISCOVERY_DB", default_db))
            except Exception as err:
                raise HTTPException(503, "Visual inference unavailable") from err
        return index

    def close():
        with lock:
            if index is not None:
                index.db.close()

    app.state.close_visual_index = close

    @app.post("/vision/manifest", dependencies=dependencies)
    def manifest(rows: list[Entry]):
        with lock:
            return get().reconcile(rows)

    @app.post("/vision/item", dependencies=dependencies)
    def put(body: Upload):
        with lock:
            get().put(body.entry, base64.b64decode(body.data, validate=True))
            return {"indexed": True}

    @app.post("/vision/query", dependencies=dependencies)
    def query(body: Query):
        with lock:
            try:
                return get().query(
                    base64.b64decode(body.data, validate=True),
                    body.category,
                    body.max_price,
                )
            except (OSError, ValueError) as err:
                raise HTTPException(422, "Invalid image") from err
