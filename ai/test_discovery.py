import sqlite3
import tempfile
import unittest
from pathlib import Path

import numpy as np
from dataset import dataset, interactions
from engine import Encoder, Index
from evaluate import metrics
from pydantic import ValidationError
from service import Query


class DiscoveryTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.encoder = Encoder()

    def test_real_embedding(self):
        vectors = self.encoder.encode(
            ["badminton racquet", "badminton racket", "electric kettle"]
        )
        self.assertEqual(vectors.shape, (3, 384))
        np.testing.assert_allclose(np.linalg.norm(vectors, axis=1), 1, atol=1e-5)
        self.assertGreater(vectors[0] @ vectors[1], vectors[0] @ vectors[2])

    def test_validation(self):
        for q in ["", "x" * 101]:
            with self.assertRaises(ValidationError):
                Query(q=q)

    def test_metrics(self):
        m = metrics(["b", "a"], {"a"}, 5)
        self.assertEqual(m["precision"], 0.2)
        self.assertEqual(m["mrr"], 0.5)
        self.assertEqual(m["recall"], 1)
        self.assertAlmostEqual(m["ndcg"], 1 / np.log2(3))

    def test_reproducibility(self):
        a, j = dataset()
        self.assertEqual((a, j), dataset())
        self.assertEqual(interactions(a), interactions(a))
        self.assertEqual(len(a), 500)

    def test_missing_model_and_damaged_derived_index(self):
        with tempfile.TemporaryDirectory() as folder:
            with self.assertRaises(FileNotFoundError):
                Encoder(folder)
            file = Path(folder) / "index.sqlite"
            file.write_bytes(b"damaged disposable fixture")
            with self.assertRaises(sqlite3.DatabaseError):
                Index(file, self.encoder)
            file.rename(file.with_suffix(".quarantined"))
            docs, _ = dataset()
            recovered = Index(file, self.encoder)
            try:
                self.assertEqual(recovered.sync(docs[:2]), 2)
                self.assertEqual(len(recovered.docs), 2)
            finally:
                recovered.db.close()

    def test_atomic_incremental_index(self):
        docs, _ = dataset()
        a, b = [d.copy() for d in [docs[1], docs[302]]]
        with tempfile.TemporaryDirectory() as folder:
            file = Path(folder) / "index.sqlite"
            idx = Index(file, self.encoder)
            self.assertEqual(idx.sync([a, b]), 2)
            a["price"] = 1
            self.assertEqual(idx.sync([a, b]), 0)
            a["title"] = "Wireless computer mouse"
            self.assertEqual(idx.sync([a, b]), 1)
            for mode in ["lexical", "semantic", "hybrid"]:
                self.assertIn(
                    b["id"], idx.search("bicycle", mode, lambda d: d["price"] > 1)
                )
            self.assertEqual(idx.recommend({}, {b["id"]: 3})[0], b["id"])
            b["available"] = False
            idx.sync([b])
            self.assertEqual(idx.recommend({}, {}), [])
            idx.db.close()
            recovered = Index(file, self.encoder)
            self.assertEqual([d["id"] for d in recovered.docs], [b["id"]])
            recovered.db.close()
