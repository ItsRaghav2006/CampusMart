"""Original procedural product illustrations. No downloaded or labelled pixels are shared."""

import io
import json
import random
import tempfile
import time
from pathlib import Path

from evaluate import metrics
from PIL import Image, ImageDraw
from vision import MODEL, REV, Entry, ImageIndex


def render(kind, seed):
    rng = random.Random(seed)
    bg = tuple(rng.randrange(145, 245) for _ in range(3))
    ink = tuple(rng.randrange(30, 125) for _ in range(3))
    pic = Image.new("RGB", (280, 260), bg)
    d = ImageDraw.Draw(pic)
    if kind == "bicycle":
        for x in [60, 175]:
            d.ellipse((x - 36, 120, x + 36, 192), outline=ink, width=7)
        d.line(
            [(60, 156), (105, 100), (130, 156), (60, 156), (151, 98), (175, 156)],
            fill=ink,
            width=6,
        )
    elif kind == "headphones":
        d.arc((62, 48, 215, 222), 175, 365, fill=ink, width=14)
        for x in [59, 191]:
            d.rounded_rectangle((x, 123, x + 25, 193), 8, fill=ink)
    elif kind == "kettle":
        d.arc((155, 85, 220, 165), 250, 110, fill=ink, width=12)
        d.polygon(
            [
                (90, 78),
                (165, 78),
                (187, 194),
                (76, 194),
                (71, 114),
                (48, 88),
                (87, 101),
            ],
            fill=ink,
        )
        d.line((92, 75, 163, 75), fill=ink, width=9)
    elif kind == "racket":
        d.ellipse((112, 37, 201, 153), outline=ink, width=8)
        for x in range(130, 190, 13):
            d.line((x, 62, x, 127), fill=ink, width=2)
        for y in range(67, 132, 13):
            d.line((126, y, 185, y), fill=ink, width=2)
        d.line((137, 145, 77, 215), fill=ink, width=12)
    elif kind == "laptop":
        d.rounded_rectangle((70, 58, 205, 155), 5, fill=ink)
        d.rectangle((79, 68, 196, 145), fill=bg)
        d.polygon([(70, 157), (205, 157), (227, 191), (51, 191)], fill=ink)
    elif kind == "calculator":
        d.rounded_rectangle((88, 39, 177, 211), 9, fill=ink)
        d.rectangle((97, 51, 168, 87), fill=bg)
        for x in range(99, 165, 17):
            for y in range(103, 194, 20):
                d.rectangle((x, y, x + 9, y + 10), fill=bg)
    elif kind == "book":
        d.polygon(
            [(66, 67), (147, 50), (211, 83), (211, 186), (134, 204), (66, 173)],
            fill=ink,
        )
        d.line([(67, 163), (134, 190), (209, 175)], fill=bg, width=5)
    else:
        d.polygon([(90, 71), (162, 71), (191, 118), (72, 118)], fill=ink)
        d.line([(132, 119), (141, 175), (115, 199)], fill=ink, width=8)
        d.ellipse((82, 192, 169, 208), fill=ink)
    pic = pic.rotate(
        rng.randrange(-24, 25),
        Image.Resampling.BICUBIC,
        fillcolor=bg,
        translate=(rng.randrange(-15, 16), rng.randrange(-13, 14)),
    )
    out = io.BytesIO()
    pic.save(out, format="PNG")
    return out.getvalue()


def main():
    families = [
        "bicycle",
        "headphones",
        "kettle",
        "racket",
        "laptop",
        "calculator",
        "book",
        "lamp",
    ]
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "vision.sqlite"
        t = time.perf_counter()
        idx = ImageIndex(path)
        load = time.perf_counter() - t
        t = time.perf_counter()
        for i, k in enumerate(families):
            for j in range(6):
                row = Entry(
                    id=f"{i * 6 + j + 1:024x}", image=str(j), category="", price=100
                )
                idx.put(row, render(k, i * 100 + j))
        indexing = time.perf_counter() - t
        rows = []
        for i, k in enumerate(families):
            relevant = {f"{i * 6 + j + 1:024x}" for j in range(6)}
            for j in range(3):
                data = render(k, 800 + i * 10 + j)
                t = time.perf_counter()
                rank = [r["id"] for r in idx.query(data)]
                ms = (time.perf_counter() - t) * 1000
                rows.append(
                    [
                        metrics(rank, relevant, 5)["precision"],
                        metrics(rank, relevant, 5)["recall"],
                        metrics(rank, relevant, 10)["recall"],
                        ms,
                    ]
                )
        print(
            json.dumps(
                dict(
                    zip(
                        ["precision5", "recall5", "recall10", "mean_ms"],
                        [sum(v) / len(v) for v in zip(*rows)],
                    )
                )
                | {
                    "queries": len(rows),
                    "indexed": 48,
                    "index_s": indexing,
                    "load_s": load,
                    "index_bytes": path.stat().st_size,
                    "model_bytes": MODEL.stat().st_size,
                    "revision": REV,
                },
                indent=2,
            )
        )
        idx.db.close()


if __name__ == "__main__":
    main()
