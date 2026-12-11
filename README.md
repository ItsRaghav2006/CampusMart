# CampusMart

CampusMart is a full-stack campus marketplace prototype for buying and selling textbooks, electronics and everyday essentials. It brings item discovery, negotiation and local handover into one workflow, with a CPU-based search service that supports keyword, semantic and hybrid retrieval.

![CampusMart homepage populated with synthetic demo listings](docs/assets/portfolio/home.webp)

## What it demonstrates

- **Shopping and discovery** — Category and price filters, personalized recommendations, image search and a read-only shopping assistant grounded in actual listings.
- **Commerce** — Buyer–seller messages and offers, transactional reservation, payment reconciliation, pickup scheduling and code-backed handover. Seller and admin tools cover listings, analytics, moderation and disputes.
- **Reliability** — Participant-scoped Socket.IO events, durable notification records, an email worker with leased retries, and backup and restore of MongoDB and uploaded media.

![Shopping assistant with catalogue results and recommendations](docs/assets/portfolio/assistant.webp)

## Architecture

React and Vite serve the browser application. Express owns access checks, catalogue eligibility, commerce and real-time events. A MongoDB replica set provides the transaction boundary. A separate FastAPI process runs quantized ONNX models on CPU and maintains a replaceable SQLite index. Express checks current listing eligibility before returning AI-ranked products. Catalogue search remains available during discovery outages.

```mermaid
flowchart LR
  Browser["React · Vite"] --> App["Express · Socket.IO"]
  App --> Mongo[("MongoDB replica set")]
  App --> Files[("Managed image storage")]
  App --> AI["FastAPI · CPU ONNX"]
  AI --> Index[("Derived SQLite index")]
  App --> Mail["Email capture or configured SMTP"]
```

- **Search:** BM25 ranks exact terms, MiniLM ranks semantic candidates by cosine similarity, and reciprocal rank fusion combines both lists. The API applies live catalogue constraints before returning results.
- **Recommendations:** The system uses recorded shopper activity and aggregate popularity. It uses catalogue eligibility checks before returning recommendations.
- **Visual search:** Validated images generate DINOv2 embeddings. Cosine-ranked candidates are filtered by similarity, current availability and image identity. The result scores are similarity measures.
- **Commerce:** An atomic reservation guards against competing orders. Online sandbox capture depends on verified provider events. Cash and direct UPI are participant-confirmed. Confirmed orders proceed to scheduled pickup or seller delivery and code-backed handover.

[Architecture and flow diagrams](docs/RELEASE_ARCHITECTURE.md) · [Security and operations](docs/FINAL_RELEASE_REPORT.md)

## Run locally

Install Node.js 24, MongoDB 8.x and optionally Python 3.11 for CPU discovery. From the repository root:

```powershell
npm.cmd --prefix backend ci
npm.cmd --prefix frontend ci
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

Configure the private backend environment with an isolated MongoDB replica-set URI, fresh JWT secret, the browser origin and `MAIL_MODE=local`. Start the replica set first. Run the next two commands in separate terminals.

```powershell
npm.cmd --prefix backend run dev
npm.cmd --prefix frontend run dev
```

Open http://localhost:5173. Register synthetic accounts and verify their inboxes through local mail capture. Optional CPU AI requires the pinned models, a shared private discovery token and `VISUAL_SEARCH=true` for image search.

For Docker, acquire the pinned models and initialize a new ignored environment file using `ops/Initialize-Environment.ps1`. Start a distinct project with `docker compose --env-file .env.local -p campusmart-local -f compose.yaml -f ops/local.yaml up --build -d --wait`. The local override captures mail. Keep the database, AI service and monitoring private.

[Native setup and environment guide](docs/LOCAL_DEVELOPMENT.md) · [Docker topology and operation](docs/DEPLOYMENT.md) · [Demo walkthrough](docs/DEMO.md)

## Verification and measurements

```powershell
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run typecheck
npm.cmd --prefix backend run build
npm.cmd --prefix backend test
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
.\.venv-discovery\Scripts\python -m unittest discover -s ai
```

The release verification passed 46 Node.js tests and 7 Python tests. The full Node run enabled browser, real CPU text and vision, and load flags. The normal test command covers the default suite without the opt-in runtime checks.

| Workload | Measured result |
| --- | --- |
| Synthetic text retrieval, 83 queries over 500 listings | Keyword nDCG@10 0.7625, semantic 0.9192, hybrid 0.9012 |
| Synthetic image retrieval, 24 queries and 48 indexed images | Precision@5 1.00 and recall@5 0.8333 |
| Transformed-photo check, three source photographs | All three originals ranked first, with zero of six distractor comparisons passing the filter |
| Phase 6 local mixed reads with four concurrent clients | 181.9 requests/s, 37.21 ms p95, zero errors in 84 requests |
| Concurrent checkout fixture | One reservation committed from 20 competing buyers |

The results describe the recorded fixtures and host. They do not establish general accuracy, production traffic capacity or performance for different camera angles. [Benchmarks](docs/PERFORMANCE_BENCHMARKS.md) · [AI evaluation details](docs/PHASE_3_AI_DISCOVERY.md) · [Image evaluation details](docs/PHASE_6_2_PRODUCT_REFINEMENT.md)

## Screenshots

Captured from the isolated demo with synthetic marketplace activity. [Discovery](docs/assets/portfolio/discover.webp) · [Product](docs/assets/portfolio/product.webp) · [Visual search](docs/assets/portfolio/visual.webp) · [Messages and offers](docs/assets/portfolio/messages.webp) · [Orders](docs/assets/portfolio/orders.webp) · [Seller analytics](docs/assets/portfolio/analytics.webp) · [Admin](docs/assets/portfolio/admin-overview.webp)

## Limits and future scope

The reference deployment is single-host and the default model evaluation is synthetic. Broader evaluation, more varied test photography, multi-host resilience and controlled live-provider verification are future work. The portfolio can be reviewed locally. Public deployment requires verified patched infrastructure images and external integration checks. [Release report](docs/FINAL_RELEASE_REPORT.md)

## License and attribution

Original CampusMart source is released under the [MIT License](LICENSE). Bundled fonts and other third-party materials retain their own terms. See [third-party notices](docs/THIRD_PARTY_NOTICES.md) for artwork provenance and model distribution details.
