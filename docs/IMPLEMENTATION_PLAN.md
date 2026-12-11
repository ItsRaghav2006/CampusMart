# 14–21 Day Master Implementation Plan

This roadmap favors a complete, measurable pilot over a large feature count. Each numbered phase is one implementation prompt/slice after its prerequisites are met. Days are focused-development estimates, not promises.

## Phase 1 — Production-ready foundation (Days 1–3)

The Phase 1B scope defers CI/CD, Redis, workers and the full TypeScript migration. The original Phase 1 scope below is historical. The implementation and verification details are in [PROJECT_STATUS.md](PROJECT_STATUS.md), and the local commands are in [LOCAL_DEVELOPMENT.md].

**Objective:** make the repository safe to change and testable.

**Scope/deliverables:** establish root workspace conventions, `.env.example`, configuration validation, TypeScript migration approach, app/server separation, versioned API skeleton, DTO validation, error middleware, request IDs/redacted logs, security headers/CORS/body limits/rate limits, health/readiness endpoints, frontend environment-based API URL, test harness, Docker Compose for MongoDB, and GitHub Actions for lint/typecheck/test/build.

**Dependencies:** Node/Mongo local setup; no external credential required for mocks. **Acceptance:** clean install works with documented commands; CI executes; invalid requests return consistent safe errors; no token/PII logs. **Tests:** config, auth middleware, validation/error responses, health endpoint, frontend build. **Security/performance:** secret validation, least CORS, payload limits, baseline API timings. **Risk/mitigation:** incremental TypeScript adoption can disrupt imports; begin with shared contracts/new modules and retain compatibility tests.

## Phase 2 — Advanced commerce engine (Days 4–7)

**Objective:** replace unsafe prototype lifecycle with reliable listing, reservation, order, and sandbox payment paths.

**Scope/deliverables:** listing/order state machines; ownership/admin policies; optimized indexes; secure media abstraction; atomic reservation with expiry; idempotency keys; payment adapter and signed webhook event ledger; cancellation/refund policy; notification outbox; moderation/audit trail; data migration/dry-run script.

**Dependencies:** Phase 1; sandbox payment credentials only when adapter is exercised. **Acceptance:** one buyer can reserve a listing under concurrency; expired/cancelled reservations release safely; invalid/replayed webhook has no effect; all state transitions are auditable. **Tests:** repository/service integration tests with transaction/conditional-update cases, webhook signature/replay tests, authorization matrix, upload limits. **Security/performance:** validate every transition; load-test concurrent reserve endpoint; inspect Mongo query plans. **Risk/mitigation:** Mongo standalone lacks transactions; implement and test conditional state update or run replica set in Compose.

## Phase 3 — Professional frontend integration (Days 8–10)

**Objective:** deliver buyer, seller, and moderator journeys against the real P0 APIs.

**Scope/deliverables:** typed API client, route-level auth UX, public catalogue/filter/detail, secure listing form/media, checkout/reservation states, buyer/seller order views, moderation queue, errors/loading/empty states, responsive/accessibility pass, browser end-to-end tests.

**Dependencies:** Phase 2 APIs/contracts. **Acceptance:** documented student and admin scenarios complete in a fresh Compose environment; UI never treats client role checks as authorization. **Tests:** component/form tests and Playwright/Cypress critical paths. **Security/performance:** no tokens in logs; no PII in public cards; image/UI loading budget measured. **Risk/mitigation:** avoid a design-system rewrite; build reusable primitives only where repeated.

## Phase 4 — AI discovery and recommendations (Days 11–14)

**Objective:** add honest, evaluated discovery improvements.

**Scope/deliverables:** search telemetry with consent, judged query set, lexical baseline, filters/ranking, optional FastAPI embedding service, embeddings pipeline/job, semantic rerank behind flag, cold-start recommendations (recent/category/popular) and evaluation report.

**Dependencies:** stable catalogue and Phase 1 worker/config. **Acceptance:** lexical baseline metrics published; semantic feature only enables if it improves agreed relevance within latency budget; fallback works when AI service is unavailable. **Tests:** contract, embedding job idempotency, relevance fixture, latency harness. **Security/performance:** minimise retained events; no sensitive data in embedding inputs; model/version provenance. **Risk/mitigation:** insufficient data; ship transparent heuristic baseline and label limitations.

## Phase 5 — Marketplace intelligence (Days 15–17)

**Objective:** introduce assistive AI and trust signals without unsafe automation.

**Scope/deliverables:** opt-in listing draft assistant, rule-based duplicate candidates, comparable-listing price range, report/risk-review queue, model/rule explanations and feedback capture. Do not auto-remove or penalize users based solely on a model.

**Dependencies:** moderation workflow, data governance, Phase 4 service if semantic similarity is used. **Acceptance:** all outputs are editable/reviewable, provenance is shown, and evaluator can reproduce rule/model version. **Tests:** adversarial input, permission, false-positive review, prompt/tool policy tests. **Security/performance:** output limits, prompt-injection boundaries, fairness/error monitoring. **Risk/mitigation:** lack of ground truth; keep P2 model claims disabled and report baseline-only results.

## Phase 6 — Production engineering and release (Days 18–20)

**Objective:** make deployment repeatable and portfolio evidence credible.

**Scope/deliverables:** production Compose/image builds, CI quality gates, dependency/security scan policy, staging configuration/runbook, observability dashboards/log schema, backup/restore drill instructions, load/concurrency/search evaluation reports, release checklist.

**Dependencies:** preceding P0 scope. **Acceptance:** fresh-environment smoke test, CI green, documented rollback, no production secrets committed. **Tests:** smoke, contract, load and webhook replay suite. **Security/performance:** tune from measurements, set log retention/redaction, verify restore procedure. **Risk/mitigation:** no cloud account required; provide local reproducible evidence and deployment templates rather than claim live hosting.

## Phase 7 — Portfolio documentation and release (Day 21)

**Objective:** produce an honest, reviewable project handoff.

**Scope/deliverables:** README, architecture decision records, API/OpenAPI guide, demo script/data, screenshots, test/evaluation summaries, limitations, security model, changelog and release notes. **Acceptance:** a reviewer can clone, configure, run, test, and understand measured results. **Tests:** documentation command walkthrough. **Risk/mitigation:** distinguish shipped behavior from roadmap/demo mocks in every artifact.

## Sequencing gates

The Phase 6.2B local application-wide audit precedes portfolio work. The review is available on port 5197 for owner visual approval. Public release remains gated by the infrastructure advisories documented in Phase 6. [Final UI audit](PHASE_6_2B_FINAL_UI_AUDIT.md)

Phase 6 uses an authenticated single-host Compose stack, durable Mongo notice outbox and optional monitoring. Local acceptance passed on 3 December 2026. Public release requires image advisory triage, hosted CI and institutional configuration. Detailed evidence is tracked in [Project status](PROJECT_STATUS.md).

Phase 5 delivers the reference-led CampusMart UI, continued use of the existing commerce and intelligence APIs, and an isolated browser review. Broader cross-device and assistive-technology verification remains release work. [Phase 5 evidence](PHASE_5_UI_UX.md)

The approved Phase 4 marketplace intelligence scope has been implemented and verified for local pilot use. Phase 5 owns the complete UI/UX redesign. Preserve role boundaries and measured discovery and commerce workflows during that redesign. [Phase 4 evidence](PHASE_4_MARKETPLACE_INTELLIGENCE.md)

The numbered estimates above are the historical roadmap. Phase 2 delivered the commerce interfaces. The approved Phase 3 discovery implementation includes working CPU inference, hybrid and lexical retrieval, recommendations and a measured synthetic baseline. Phase 4 can build on these APIs after scope review. The complete UI/UX redesign belongs to Phase 5. Independent student relevance judgments and concurrent-load measurements remain release work. [Current implementation status](PROJECT_STATUS.md)

Do not start payment, messaging, or AI feature implementation until Phase 1 security/testing baseline is accepted. Do not claim ML quality without data and offline evaluation. Defer Redis, WebSockets, vector storage, and FastAPI until a delivered feature needs each one.

Phase 6.2 refines registration, profile updates, commerce workspaces and catalogue relevance before portfolio preparation. [Phase 6.2 evidence](PHASE_6_2_PRODUCT_REFINEMENT.md)

Phase 6.3 security review and Phase 7 portfolio preparation are tracked together in the [final release report](FINAL_RELEASE_REPORT.md). Git publication requires owner approval. Public deployment remains a separate gate.
