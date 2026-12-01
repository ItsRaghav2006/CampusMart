import json
import math
import platform
import statistics
import tempfile
import time
from collections import Counter
from pathlib import Path

from dataset import dataset, interactions
from engine import VERSION, Encoder, Index


def metrics(rank, rel, k):
    hits = [i for i, x in enumerate(rank[:k]) if x in rel]
    ideal = sum(1 / math.log2(i + 2) for i in range(min(k, len(rel))))
    return {
        "precision": len(hits) / k,
        "recall": len(hits) / max(1, len(rel)),
        "ndcg": sum(1 / math.log2(i + 2) for i in hits) / max(1, ideal),
        "mrr": 1 / (1 + hits[0]) if hits else 0,
        "hit": int(bool(hits)),
    }


def mean(rows):
    return {k: round(statistics.mean(r[k] for r in rows), 4) for k in rows[0]}


def main():
    docs, queries = dataset()
    t = time.perf_counter()
    encoder = Encoder()
    load = time.perf_counter() - t
    eligible = [d for d in docs if d["available"]]
    with tempfile.TemporaryDirectory() as folder:
        file = Path(folder) / "index.sqlite"
        index = Index(file, encoder)
        t = time.perf_counter()
        index.sync(eligible)
        report = {
            "platform": platform.platform(),
            "cpu": platform.processor(),
            "version": VERSION,
            "load_s": load,
            "index_s": time.perf_counter() - t,
            "index_bytes": file.stat().st_size,
            "queries": len(queries),
            "catalogue": len(docs),
            "eligible": len(eligible),
        }
        encoder.encode(["warmup"])
        for mode in ["lexical", "semantic", "hybrid"]:
            rows = []
            for q, f, rel in queries:
                t = time.perf_counter()
                rank = index.search(
                    q,
                    mode,
                    lambda d, f=f: (
                        d["category"] == f.get("category", d["category"])
                        and d["price"] <= f.get("max_price", 1e10)
                    ),
                )
                ms = (time.perf_counter() - t) * 1000
                a, b = metrics(rank, rel, 5), metrics(rank, rel, 10)
                rows.append(
                    {
                        "p5": a["precision"],
                        "r5": a["recall"],
                        "r10": b["recall"],
                        "ndcg10": b["ndcg"],
                        "mrr10": b["mrr"],
                        "ms": ms,
                    }
                )
            report[mode] = mean(rows)
        events = interactions(docs)
        for method in ["popular", "content", "personalized"]:
            rows, cold, coverage = [], [], set()
            popularity = Counter()
            for uid in range(100):
                popularity.update(
                    {
                        item
                        for day, user, item, kind in events
                        if day < 9 and user == uid
                    }
                )
            for uid in range(100):
                train = [e for e in events if e[0] < 9 and e[1] == uid]
                signals = {}
                for day, _, item, kind in train:
                    signals[item] = max(
                        signals.get(item, 0),
                        {"view": 1, "wish": 4, "offer": 5, "purchase": 8}[kind]
                        * 2 ** (-(9 - day) / 30),
                    )
                rel = {
                    item for day, user, item, _ in events if day >= 9 and user == uid
                } - signals.keys()
                if not rel:
                    continue
                used = (
                    signals
                    if method == "personalized"
                    else ({train[-1][2]: 1} if method == "content" and train else {})
                )
                rank = [
                    i
                    for i in index.recommend(used, popularity, 100)
                    if i not in signals
                ][:10]
                coverage.update(rank)
                result = metrics(rank, rel, 10)
                rows.append(result)
                if not train:
                    cold.append(result)
            report[method] = {
                **mean(rows),
                "coverage": round(len(coverage) / len(eligible), 4),
                "cold_hit": mean(cold)["hit"],
            }
        index.db.close()
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
