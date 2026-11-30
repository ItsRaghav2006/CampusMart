# CampusMart Agent Instructions

## Operating principles

- Read this file, the relevant `docs/` material, and the existing feature path before changing code.
- Preserve working behavior. Work in complete vertical slices (schema/data access, API, UI, tests, and documentation where applicable), not disconnected stubs.
- Keep CampusMart a modular monolith unless `docs/ARCHITECTURE.md` explicitly justifies a separate service. Do not introduce microservices, Kubernetes, or overlapping data stores without an approved architecture change.
- Prefer small, maintained dependencies and Windows-compatible commands and scripts. Do not hardcode credentials, URLs, or secrets; update `.env.example` and documentation when configuration changes.
- Treat user input, uploads, auth data, payments, and webhooks as untrusted. Use validation, authorization, least privilege, safe error responses, and idempotency/concurrency controls.
- Never fabricate implemented features, model quality, benchmark results, test results, or deployment status. Label prototypes, baselines, and unverified paths clearly.

## Engineering workflow

1. Inspect the related routes, controllers/services, schemas, client API usage, and tests first.
2. Follow the target boundaries and naming conventions in `docs/ARCHITECTURE.md`.
3. Implement the smallest maintainable solution that satisfies the requested outcome; avoid unrelated refactors.
4. Add or update meaningful automated tests for each behavior, including authorization and failure cases for APIs.
5. Run relevant formatter/lint, typecheck, unit/integration tests, and production build. Report commands actually run and their outcome; record any environmental blocker.
6. Update docs, environment examples, and the project status when scope or operational requirements change.

## Repository safety

- Inspect `git status` before and after work and preserve unrelated uncommitted changes.
- Do not delete files, reset/rewrite Git history, commit, push, deploy, call paid services, or run destructive database operations unless the user explicitly authorizes it.
- Resolve routine local implementation and environment issues independently. Ask only for significant blockers, external credentials, irreversible actions, or major architectural decisions.
- Finish with a concise completion report naming changed files, verified results, and remaining limitations.
