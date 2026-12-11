# CampusMart portfolio brief

CampusMart is a campus marketplace prototype that combines role-scoped commerce with local AI retrieval. Buyers can discover listings and negotiate with sellers. Sellers and administrators can manage listings, track fulfillment and moderate disputes.

## Resume bullets

- Built a React, Express and MongoDB marketplace with transactional inventory allocation, role-scoped messaging and code-backed handover. A concurrency fixture committed one reservation across 20 competing buyers.
- Implemented CPU hybrid search with BM25, quantized MiniLM embeddings and reciprocal rank fusion, plus DINOv2 visual retrieval. Hybrid search measured 0.9012 nDCG@10 on 83 curated synthetic queries.
- Verified 46 Node.js and 7 Python tests covering account verification, browser workflows, local inference, payment events and worker recovery. Maintained an authenticated single-host Compose design with optional monitoring.

## Technical explanation

**Source of truth.** MongoDB owns account, inventory and order state. Transactions update a listing and its associated order, notices and job records together. HTTP retries use request identities where applicable. Signed provider events are verified and deduplicated before affecting commerce.

**Retrieval and ML.** Express synchronizes eligible catalogue metadata into a private FastAPI service. Text retrieval combines BM25 and a quantized MiniLM encoder. A separate DINOv2 index serves image similarity on CPU. Express revalidates index hits against current inventory. The assistant selects supported read-only operations and uses catalogue evidence rather than generated item facts. The optional local LLM can help select an operation under a constrained contract.

**Operations.** A change stream drives authenticated real-time delivery. Notices persist across reconnects. Timed email leases recover stalled jobs. SQLite is derived and can be rebuilt after index damage. Existing health, metrics, local restores and CI workflows exercise the single-host design.

## Verified evidence

The synthetic text set measured hybrid nDCG@10 of 0.9012, semantic 0.9192 and keyword 0.7625. The synthetic vision set recorded precision@5 of 1.00 and recall@5 of 0.8333 over 24 queries. A separate three-photo transformed-copy check ranked all three originals first. The Phase 6 mixed-read run measured 181.9 requests/s and 37.21 ms p95 at four concurrent clients. These are small fixture measurements. They cannot be generalized to a public marketplace. [Benchmarks](PERFORMANCE_BENCHMARKS.md) · [Release evidence](FINAL_RELEASE_REPORT.md)

## Interview questions

| Question | Answer |
| --- | --- |
| Why put SQLite behind FastAPI? | The index is a rebuildable retrieval cache. Express and MongoDB remain authoritative for availability and access. A local SQLite file keeps the CPU prototype deployable on one host. |
| Why use reciprocal rank fusion? | The lexical and vector scorers return incomparable numeric scales. Rank fusion combines evidence by rank without treating their scores as calibrated probabilities. Evaluate against lexical and semantic baselines before choosing a default. |
| How do you prevent selling one item twice? | A Mongo transaction conditionally updates the available listing and creates an order. Competing updates lose the condition or retry. Payment processing cannot allocate unverified inventory. |
| How do you protect notifications and messaging? | Verify the session and current identity, check participants and scope reads and writes to their records. Socket rooms target a single authenticated user. The durable inbox recovers events after reconnect. |
| What happens if the mail worker crashes? | A claim lease expires and another worker can recover it. Jobs retry with limits. Provider acceptance during a crash can produce duplicate delivery, so the system does not promise exactly-once SMTP. |
| What would you change for a larger deployment? | Measure real workloads, add replica redundancy and shared media, coordinate workers and Socket.IO routing, and evaluate a multi-writer retrieval store. Verify patched infrastructure and real integration behavior before a pilot. |

## LinkedIn announcement draft

I built CampusMart, a campus marketplace engineering project that brings catalogue discovery, negotiation and local fulfillment into one workflow. It includes CPU-based semantic and hybrid search, visual retrieval, transactional checkout, private messaging and seller/admin tools. I tested the core paths using isolated fixtures, including competing checkout attempts and worker recovery, and documented what the evaluations measure and where the single-host design runs out of headroom.

**GitHub description** — Campus marketplace prototype with CPU hybrid and visual search, transactional checkout, real-time messaging and local fulfillment.
