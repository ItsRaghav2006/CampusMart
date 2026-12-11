import tempfile
import unittest
from pathlib import Path

from evaluate_visual import render
from vision import Entry, ImageIndex


class VisualRetrievalTest(unittest.TestCase):
    def test_real_embeddings_updates_and_filters(self):
        with tempfile.TemporaryDirectory() as temp:
            index = ImageIndex(Path(temp) / "test.sqlite")
            a = Entry(id="a" * 24, image="one", category="cycle", price=50)
            b = Entry(id="b" * 24, image="two", category="book", price=10)
            try:
                self.assertEqual(index.reconcile([a, b]), [a.id, b.id])
                index.put(a, render("bicycle", 1))
                index.put(b, render("book", 2))
                self.assertEqual(index.reconcile([a, b]), [])
                self.assertEqual(index.query(render("bicycle", 17))[0]["id"], a.id)
                self.assertEqual(index.query(render("bicycle", 17), "cycle", 40), [])
                self.assertEqual(index.reconcile([b]), [])
                self.assertEqual(index.query(render("bicycle", 17))[0]["id"], b.id)
                b.image = "replacement"
                self.assertEqual(index.reconcile([b]), [b.id])
                self.assertEqual(index.query(render("book", 4)), [])
            finally:
                index.db.close()
