"""CPU retrieval over a small public catalogue. SQLite commits a complete snapshot."""

import hashlib
import json
import math
import re
import sqlite3
from collections import Counter
from pathlib import Path

import numpy as np
import onnxruntime as ort
from inference_timing import measure_inference
from tokenizers import Tokenizer

ROOT = Path(__file__).resolve().parent
REVISION = "751bff37182d3f1213fa05d7196b954e230abad9"
VERSION = "minilm-mean-v1-" + REVISION


class Encoder:
    def __init__(self, directory=None):
        directory = Path(directory or ROOT / ".local/model")
        if (directory / "revision").read_text().strip() != REVISION:
            raise ValueError("Model revision mismatch")
        self.tokenizer = Tokenizer.from_file(str(directory / "tokenizer.json"))
        self.tokenizer.enable_padding()
        self.tokenizer.enable_truncation(max_length=128)
        opts = ort.SessionOptions()
        opts.intra_op_num_threads = 2
        self.session = ort.InferenceSession(
            str(directory / "model.onnx"), opts, providers=["CPUExecutionProvider"]
        )

    def encode(self, texts):
        vectors = []
        for start in range(0, len(texts), 32):
            tokens = self.tokenizer.encode_batch(texts[start : start + 32])
            inputs = {
                key: np.array([getattr(t, attr) for t in tokens], dtype=np.int64)
                for key, attr in [
                    ("input_ids", "ids"),
                    ("attention_mask", "attention_mask"),
                    ("token_type_ids", "type_ids"),
                ]
            }
            with measure_inference():
                hidden = self.session.run(None, inputs)[0]
            mask = inputs["attention_mask"][:, :, None]
            means = (hidden * mask).sum(1) / mask.sum(1)
            vectors.extend(
                (
                    means
                    / np.maximum(np.linalg.norm(means, axis=1, keepdims=True), 1e-9)
                ).astype("float32")
            )
        return np.array(vectors)


def words(text):
    return re.findall(r"[a-z0-9]+", text.casefold())


class Index:
    def __init__(self, db, encoder):
        self.db = sqlite3.connect(db, check_same_thread=False)
        try:
            self.initialize(encoder)
        except Exception:
            self.db.close()
            raise

    def initialize(self, encoder):
        self.db.execute(
            "CREATE TABLE IF NOT EXISTS items(id TEXT PRIMARY KEY, data TEXT, fingerprint TEXT, vector BLOB)"
        )
        self.db.execute(
            "CREATE TABLE IF NOT EXISTS metadata(name TEXT PRIMARY KEY, value TEXT)"
        )
        with self.db:
            if self.db.execute(
                "SELECT value FROM metadata WHERE name='version'"
            ).fetchone() != (VERSION,):
                self.db.execute("DELETE FROM items")
                self.db.execute(
                    "INSERT OR REPLACE INTO metadata VALUES ('version',?)", (VERSION,)
                )
        self.encoder = encoder
        self.load()

    def load(self):
        rows = self.db.execute("SELECT data,vector FROM items ORDER BY id").fetchall()
        self.docs = [json.loads(row[0]) for row in rows]
        self.vectors = np.array(
            [np.frombuffer(row[1], dtype=np.float32) for row in rows]
        )
        self.terms = [
            Counter(
                words(
                    d["title"]
                    + " "
                    + d["title"]
                    + " "
                    + d["category"]
                    + " "
                    + d["description"]
                )
            )
            for d in self.docs
        ]
        self.lengths = [sum(t.values()) for t in self.terms]
        self.avg = sum(self.lengths) / max(len(rows), 1)
        self.df = Counter(term for terms in self.terms for term in terms)

    def sync(self, docs):
        current = {
            i: (data, fp, vec)
            for i, data, fp, vec in self.db.execute("SELECT * FROM items")
        }
        writes, changed = [], []
        for d in docs:
            text = " ".join([d["title"], d["category"], d["description"]])
            fp = hashlib.sha256((VERSION + text).encode()).hexdigest()
            data = json.dumps(d, sort_keys=True)
            old = current.pop(d["id"], None)
            if old and old[1] == fp:
                if old[0] != data:
                    writes.append((d["id"], data, fp, old[2]))
            else:
                changed.append((d["id"], data, fp, text))
        for i in range(0, len(changed), 32):
            batch = changed[i : i + 32]
            vectors = self.encoder.encode([row[3] for row in batch])
            writes.extend(
                (*row[:3], vec.tobytes())
                for row, vec in zip(batch, vectors, strict=True)
            )
        with self.db:
            self.db.executemany("DELETE FROM items WHERE id=?", [(k,) for k in current])
            self.db.executemany("INSERT OR REPLACE INTO items VALUES (?,?,?,?)", writes)
        if writes or current:
            self.load()
        return len(changed)

    def search(self, query, mode, eligible, limit=100, fusion_k=60):
        if not self.docs or not query.strip():
            return []
        indices = [i for i, d in enumerate(self.docs) if eligible(d)]
        ranks = []
        if mode != "semantic":
            scores = {}
            for i in indices:
                score = 0
                for w in words(query):
                    tf = self.terms[i][w]
                    idf = math.log1p(
                        (len(self.docs) - self.df[w] + 0.5) / (self.df[w] + 0.5)
                    )
                    score += (
                        idf
                        * tf
                        * 2.2
                        / (
                            tf
                            + 1.2 * (0.25 + 0.75 * self.lengths[i] / max(1, self.avg))
                        )
                    )
                if score:
                    scores[i] = score
            ranks.append(sorted(scores, key=lambda i: -scores[i])[:limit])
        if mode != "lexical":
            sim = self.vectors @ self.encoder.encode([query])[0]
            ranks.append(
                sorted((i for i in indices if sim[i] >= 0.22), key=lambda i: -sim[i])[
                    :limit
                ]
            )
        scores = Counter()
        for rank in ranks:
            for j, i in enumerate(rank):
                scores[i] += 1 / (fusion_k + j + 1)
        return [
            self.docs[i]["id"]
            for i in sorted(scores, key=lambda i: (-scores[i], i))[:limit]
        ]

    def recommend(self, signals, popular, limit=40, mix=(0.8, 0.15, 0.05)):
        positions = {d["id"]: i for i, d in enumerate(self.docs)}
        history = [
            (positions[k], v) for k, v in signals.items() if k in positions and v > 0
        ]
        if not history:
            return sorted(
                (k for k in positions if self.docs[positions[k]]["available"]),
                key=lambda k: (-popular.get(k, 0), k),
            )[:limit]
        idx, weights = zip(*history)
        profile = np.average(self.vectors[list(idx)], axis=0, weights=weights)
        affinity = self.vectors @ profile / max(np.linalg.norm(profile), 1e-9)
        categories = Counter()
        for i, w in history:
            categories[self.docs[i]["category"]] += w
        price = np.average([self.docs[i]["price"] for i in idx], weights=weights)

        def score(i):
            d = self.docs[i]
            price_fit = math.exp(-abs(math.log((1 + d["price"]) / (1 + price))))
            return (
                mix[0] * affinity[i]
                + mix[1] * categories[d["category"]] / sum(weights)
                + mix[2] * price_fit
            )

        selected, deferred, counts = [], [], Counter()
        for i in sorted(range(len(self.docs)), key=lambda i: -score(i)):
            d = self.docs[i]
            if not d["available"] or d["id"] in signals:
                continue
            title = d["title"].casefold()
            (selected if counts[title] < 2 else deferred).append(d["id"])
            counts[title] += 1
        return (selected + deferred)[:limit]
