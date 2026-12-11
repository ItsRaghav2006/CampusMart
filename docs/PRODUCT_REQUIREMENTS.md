# CampusMart 2.0 Product Requirements

Verified students can compare live listings, search using an image and inspect asking-price evidence. Sellers review suggested listing fields before publishing and can inspect their own aggregate activity. Administrators review explainable signals and record resolutions. The shopping assistant has read-only tools. [Phase 4 behavior and limitations](PHASE_4_MARKETPLACE_INTELLIGENCE.md)

Phase 3 adds a discovery page with three retrieval modes, explicit filters, suggestions, personalized and cold-start recommendations, trending and recent listings. Similar listings appear in product detail. Search metrics and recommendation metrics are evaluated on synthetic data. Real student relevance and engagement remain unmeasured. The full visual redesign is deferred to Phase 5. [Evaluation and limitations](PHASE_3_AI_DISCOVERY.md)

## Product goal and guardrails

The Phase 2 student experience includes public campus handovers, optional seller delivery with an upfront fee, verified-student chat, offers, and a single buyer allocation per listing. Inspect the goods before recording cash or direct UPI payment. Only the buyer requests a handover code, and only the associated seller submits it. Participants may report a missed meeting or open a dispute. Completed counterparties can publish one review each. Administrators maintain pickup locations, moderate reported reviews, record dispute resolutions and check sandbox payments. [Commerce acceptance and operating rules](PHASE_2_COMMERCE.md)

CampusMart is a campus-restricted peer marketplace for safe discovery, reservation, payment, and handoff of second-hand goods. Release value is trustworthy commerce first; AI augments discovery and operations only when it is measurable, explainable, and has proper data consent.

### Priority model

| Priority | Scope | Release definition |
| --- | --- | --- |
| P0 | Required for a reliable pilot | Secure accounts, verified campus eligibility, listings/search, atomic reservation/order lifecycle, sandbox payment and webhook, moderation, notifications, auditability, responsive frontend, test/CI baseline. |
| P1 | High portfolio/product value after P0 | Wishlist, real-time messaging/negotiation, recommendations, hybrid search, listing assistant, duplicate/fraud review signals, admin operations. |
| P2 | Validate before building | Visual similarity search, fair-price model, grounded shopping assistant, advanced anomaly models, broad WebSocket live updates. |

## P0 requirements

- Authentication: validated registration/login, password hashing/reset policy, configured session/token approach, roles (`student`, `moderator`, `admin`), rate limiting, and campus-domain verification or a clearly marked approved-invite pilot flow.
- Listings: create/edit/archive own listings; validate price/category/condition/location; secure image upload; moderation state; public approved catalogue with lexical search, filters, sort, pagination, and seller-safe detail projection.
- Commerce: explicit listing states (`draft`, `pending_review`, `active`, `reserved`, `sold`, `archived`); reservation expiry and atomic acquisition; buyer/seller views; cancellation/expiry rules; immutable price snapshot; order-state transition policy and audit events.
- Payments: sandbox-only provider adapter; server-created payment intent/order; verified signed, idempotent webhooks; payment event storage and reconciliation screen. Never label a direct client endpoint as payment confirmation.
- Trust/admin: report listing/user, moderation queue and reasons, admin authorization, audit trail for state changes, transactional email/outbox notifications, safety guidance and data-retention policy.
- Engineering: typed API contracts, validation, consistent error format, indexes, health endpoint, structured/redacted logs, environment examples, unit/integration/e2e tests, CI, Docker Compose local stack, accessible responsive UI.

## P1 requirements

- Wishlist and saved searches, notifications for price/status and reservation expiry.
- Conversation threads associated with listing/order, rate/abuse controls, block/report, and real-time delivery only where it materially improves message UX.
- Hybrid search: MongoDB text/lexical candidate retrieval, filters, semantic rerank with a documented embedding model, explainable fallback, offline relevance set and latency metrics.
- Recommendations: recently viewed/category/similar-item and popular-within-campus baselines; event tracking with consent; no claims of personalization quality before offline evaluation.
- Listing assistant: optional description/title/category suggestions from user-provided inputs; output is editable, clearly AI-generated, and does not auto-publish.
- Duplicate/fraud signals: deterministic similarity/rules and moderator review queues, not automatic punitive actions.

## P2 discovery requirements

- Visual search only after lawful image data, embedding evaluation queries, and an image moderation/privacy review exist.
- Fair-price estimation only after enough representative completed sales exist. Start with comparable listing ranges and show sample size/confidence; do not present a regression as ground truth.
- Shopping assistant only with an allowlisted, read-only tool set (catalogue lookup/filter, policy FAQ), retrieved source citations, input/output controls, and escalation rather than autonomous transactions.
- Anomaly models only after labelled outcomes or a transparent rule baseline. Monitor false positives, disparate impact, and reviewer overturns.

## Non-functional acceptance targets

- Every mutable endpoint validates input, authenticates where needed, authorizes ownership/role, returns safe errors, and has success/failure tests.
- A concurrent-reservation test demonstrates at most one active reservation/order for a listing.
- Payment webhook replays create no extra state changes; signature-invalid requests are rejected.
- Pilot performance target: p95 public catalogue/search API under 500 ms on a representative local dataset; record machine, dataset size, and method with each result rather than inventing a benchmark.
- Search evaluation: maintain judged queries; report Recall@k/NDCG@k and p95 latency for lexical baseline before enabling semantic reranking.
- Accessibility: keyboard flow, labelled inputs, clear error states, mobile layout checks for primary buyer/seller paths.
