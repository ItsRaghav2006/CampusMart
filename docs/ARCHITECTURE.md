# Target Architecture

## Phase 6 deployment

Nginx serves the built React client and proxies same-origin traffic to the Express monolith. Express owns catalogue eligibility, payment verification, Socket.IO, the notice outbox and the email worker. Mongo transactions on an authenticated replica set commit inventory and notices together. Local files persist uploaded images, and a private CPU FastAPI process owns the rebuildable SQLite ranking index. The optional Prometheus and Grafana profile has loopback-only administration. [Deployment topology](DEPLOYMENT.md)

## Phase 4 marketplace intelligence

Express owns the read-only shopping tool registry, listing drafting, live comparable prices, seller-scoped aggregations and administrator review records. The existing FastAPI service runs optional quantized image inference against a vision table in the discovery SQLite database. Text and image reconciliation run independently. A loopback-only chat provider can choose validated actions or categories. Core commerce runs independently of both providers. [Contracts and data flow](PHASE_4_MARKETPLACE_INTELLIGENCE.md)

## Implemented Phase 3 discovery path

React calls Express for search, suggestions and recommendation cards. Express owns authorization and eligibility and reads the current MongoDB catalogue before returning any card. An optional authenticated loopback FastAPI process ranks IDs using CPU embeddings and a small persistent SQLite index. Express reconciles the catalogue every minute and serves database-backed results during AI downtime. [Data flow and contracts](PHASE_3_AI_DISCOVERY.md)

## Phase 1 implementation

The running application remains a modular Express application with MongoDB and the existing `/api` routes. `app.js` configures middleware, health and routes without opening a database connection. `server.js` validates configuration and starts only after MongoDB and the account index are ready. Strict Zod request schemas feed the controllers, and an allowlisted TypeScript logger omits raw request data and exception details. See [local development](LOCAL_DEVELOPMENT.md).

JWT sessions use HS256 with issuer, audience, expiry and a database-backed version that changes on password updates or resets. Authorization reads the role from MongoDB. The frontend retains browser storage for Bearer tokens, so client-side XSS remains a session risk. Verified campus membership is enforced on the server for purchases, listing changes and moderation. Email links carry high-entropy tokens in the URL fragment and MongoDB retains only hashes. The app uses local mail files during development and TLS SMTP in production.

Uploads are limited to one 3 MiB image per request, decoded under a pixel limit and re-encoded to WebP. The storage service writes after authorization and validation, and cleans up files when persistence fails. The database and files remain separate resources. An interruption between writes can leave an orphan for operator cleanup.

## Phase 2 implementation

The Express process owns the order state machine, signed payment ingestion, authenticated Socket.IO service and a 30-second expiry/reminder sweep. MongoDB transactions couple each inventory change to its order, history and notices. The deployment requires a replica set. A single local member suffices for testing. The browser can verify checkout submission and display committed outcomes. Only trusted backend transitions change those outcomes. See [commerce contracts and transaction diagrams](PHASE_2_COMMERCE.md).

The architecture below describes the longer-term design.

## Decision summary

Evolve the current app into a TypeScript modular monolith: React/Vite/TypeScript frontend plus Node/Express/TypeScript API, with MongoDB as the commerce source of truth. Add Redis and a worker only when notification, expiry, or indexing jobs are implemented. Add a small FastAPI AI service only for embedding/inference workloads that are not practical in the Node API. This keeps local development lightweight and preserves the existing MERN concepts while creating clear seams for AI work.

```mermaid
flowchart LR
  Browser[React + TypeScript SPA] -->|HTTPS JSON / WebSocket later| API[Express modular monolith]
  API --> Auth[Auth, RBAC, validation]
  API --> Commerce[Listings, reservations, orders, payments]
  API --> Discovery[Lexical search and filters]
  API --> Mongo[(MongoDB: source of truth)]
  API --> Store[Object storage: MinIO local / S3-compatible prod]
  API --> Queue[(Redis)]
  Queue --> Worker[Node worker: email, expiry, indexing]
  Worker --> Mail[Email sandbox/provider]
  Commerce <-->|signed webhook| Payment[Sandbox payment provider]
  Discovery <-->|optional embeddings| AI[FastAPI AI service]
  AI --> Vector[(Vector index: deferred)]
```

## Boundaries

| Layer | Responsibility |
| --- | --- |
| API transport | Versioned routes, auth context, validation, response/error mapping, OpenAPI contract. |
| Domain modules | `identity`, `listings`, `catalog`, `orders`, `payments`, `moderation`, `notifications`, `admin`. Each owns service policies and repositories. |
| Infrastructure | Mongo repositories/migrations, object storage, payment/mail adapters, queue/logging/metrics. Keep provider-specific code out of domain services. |
| Frontend | Feature folders, typed API client, server-state cache, route guards as UX only, form validation, accessible components. |
| Worker | Idempotent jobs keyed by durable event/outbox records; reservation expiry, email, search/index refresh. |
| AI (optional) | Versioned inference endpoints, model metadata, embeddings/re-rank only. No ownership of orders or payments. |

## Data design and migration

Retain MongoDB for compatibility. Add server-managed timestamps, a `Listing` lifecycle, `Reservation`/expiry fields or collection, immutable `Order` price/item snapshots, `PaymentAttempt`/webhook-event records, `Notification`/outbox events, and moderation/audit records. Use explicit enums and schema validation.

Start indexes with: normalized unique user email; listings by `(status, category, createdAt)`, seller/status, and price; reservations by expiry; orders by buyer/createdAt and seller/createdAt; unique provider event id; and a partial unique active reservation/order constraint if the chosen Mongo design supports it. Verify each index from actual query plans and dataset size. Replace regex-as-primary-search with Mongo text/Atlas Search equivalent only after evaluating relevance and hosting constraints.

For reservation correctness, use one conditional `findOneAndUpdate` against `status: active` with expiry conditions, or a Mongo transaction on a replica-set deployment. Both operation and release/cancel must be idempotent. Do not rely on a process-local lock.

## Technology decisions

| Decision | Choose | Why / trade-off |
| --- | --- | --- |
| Web stack | React + Vite + TypeScript; Node + Express + TypeScript | Closest safe migration from current code; types prevent contract drift. NestJS is not necessary for this scope. |
| Database | MongoDB | Existing models and document-oriented listings fit; require deliberate indexes and transaction-capable local setup for selected flows. PostgreSQL is an alternative only if relational reporting/transactions outgrow Mongo. |
| Cache/jobs | Redis + BullMQ, deferred until P0 async tasks | Useful for rate limits, job queues and expiry; adds an operational dependency, so not a first-day requirement. |
| Search | Mongo lexical first; vector retrieval/rerank later | Avoids premature vector DB. Evaluate local Qdrant Docker or hosted Mongo vector capability only when semantic use cases and judgments exist. |
| Files | MinIO in Compose locally, S3-compatible object storage later | Avoids serving arbitrary uploads from the API filesystem. |
| Realtime | Start with persisted messages + polling; Socket.IO only for P1 messaging | Reduces state/reconnect complexity until messaging is validated. |
| AI | Python FastAPI only for embeddings/multimodal/model inference | Python ecosystem is justified there; Node API remains commerce authority. |
| Ops | Docker Compose, GitHub Actions, structured JSON logs, health/readiness endpoints | Reproducible local development and credible delivery without Kubernetes. |

## Security architecture

Use configuration validation at boot, strong secret management outside Git, origin allowlists, Helmet/CSP, request/file limits, DTO validation, rate limits, safe errors, redacted structured logs, provider webhook verification, signed object URLs, and audit events. Decide deliberately between short-lived access tokens with refresh rotation or secure same-site HttpOnly cookie sessions; document the XSS/CSRF controls selected. Authenticate/authorize every server mutation independent of UI guards.

## Migration approach

1. Freeze the current API behavior with characterization tests where useful; add versioned `/api/v1` endpoints instead of silently breaking existing routes.
2. Add TypeScript tooling incrementally by module or migrate as a planned foundation slice. Extract app construction from process startup for testability.
3. Introduce validation, error middleware, logging/config, and new schemas/indexes before replacing commerce paths.
4. Migrate active listings/orders with a reversible script and dry-run report; preserve identifiers or create mapping records. Back up production data before any real migration.
5. Switch frontend feature by feature behind documented compatibility boundaries; remove legacy endpoints only after tests and pilot verification.
