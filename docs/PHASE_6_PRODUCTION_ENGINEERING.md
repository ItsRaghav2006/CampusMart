# Phase 6 production engineering

The Phase 5 checkpoint on develop is `d3379f12030ac1875d487dd4b76250f8c6e9647a`. The design reference remains a local user asset. Phase 6 adds the single-host application stack, operational tooling, durable buyer/seller notifications and email delivery. The implementation remains in the working tree for review.

## Architecture and operating guides

| Topic | Guide |
| --- | --- |
| Topology, private configuration, HTTPS, upgrades and rollback | [Deployment](DEPLOYMENT.md) |
| Liveness/readiness, logs, metrics, alerts, backups and restore | [Operations](OPERATIONS_RUNBOOK.md) |
| Event and recipient matrix, preferences, dispatch, retries, Gmail and authorized smoke testing | [Notifications and email](NOTIFICATIONS_AND_EMAIL.md) |
| Measured latency, throughput, inference and frontend delivery | [Benchmarks](PERFORMANCE_BENCHMARKS.md) |

The deployment serves React through Nginx. The Express modular monolith owns checkout, authorization, Socket.IO, account mail and the marketplace mail worker. MongoDB is authoritative. Its private authenticated replica set is initialized idempotently with separate operator and application credentials. Images persist separately from Mongo. FastAPI loads pinned CPU models, keeps a derived SQLite index and returns ranked candidates to Express for live eligibility checks. Prometheus and Grafana are optional. The mail job lives inside the recipient notice document, so transaction rollback covers both without another collection or broker.

## Verification

The complete isolated run passed 46 Node tests and seven Python tests. This includes the existing Phase 5 regressions. Tests exercised actual headless Edge, FastAPI, ONNX and a temporary Mongo replica set. A captured email transport and a local payment-provider fixture handled external effects. The browser exercised registration/login, role restrictions, seller listing and image upload, search, wishlist, messages, offers, checkout, recorded cash, signed mock capture with seller delivery, scheduling, participant confirmation, code handover, review, assistant, visual upload, analytics, trust review, notification read state, navigation and persisted preferences. A review notification and an outbox job can survive the browser session that created them.

The API tests exercised transaction rollback, duplicate webhook handling, the capture/cancellation race, reservation expiry, repeated reminders, two-party authorization, private socket messages and reconnection after an offline event. Notification tests covered owner-only read status, duplicate events, distinct buyer/seller jobs and buyer confirmation content, optional offer preferences, price-drop recipients, leased-job recovery, retry backoff and a terminal failure. A checkout committed while a mocked transport deliberately stalled. Real SMTP and real-money payments remain untested.

The optional monitoring check verified a healthy Prometheus target and eight provisioned Grafana panels. Promtool loaded the configuration and all four alert rules. During an isolated database interruption liveness returned 200 and readiness returned 503. Readiness recovered to 200 after restart. During an isolated AI interruption search returned catalogue results and checkout readiness stayed healthy. Python tests reopened persisted indexes, rejected a damaged disposable index, quarantined it and rebuilt derived records. A missing model directory failed explicitly.

The recovery drill stopped only the disposable source API, archived its database and uploads, validated checksums, and restored into a new authenticated replica set. It verified a synthetic category through the restored API, the original upload bytes and an outstanding email job with delivery disabled. A later restart retained the same records. A second restore into separate volumes served a 24-by-24 WebP byte-for-byte through the API with the pending job intact. The archive had two synthetic Mongo documents. Production-scale restore time, multi-host failover and external payment/email reconciliation remain operator responsibilities.

## Database and accessibility evidence

Case-folded account lookup and verification hashes, catalogue category/approval and seller lookup, buyer orders, reservation expiry, payment event identity, offer/conversation relationships, thread messages, recipient notices, unique reviews and activity retention were reviewed. New notice indexes cover unread status by recipient and due jobs by status. The measured unread query returned 79 records, examined 79 keys and 79 documents, and used the user/read index. No production-volume speedup is claimed. Seller analytics and trust matching can still scan candidate records. Establish representative volumes before adding secondary indexes.

Axe checks on desktop light home, mobile dark home and authenticated order detail passed the selected WCAG A/AA rules. Verification uncovered dark-theme contrast during animated color changes and a low-contrast category link. Controls now retain stable colors during the theme change. Browser tests exercised native focusable controls, responsive navigation and labeled forms. Notification preferences persisted after reload. Full assistive-technology testing, device-specific testing and a formal WCAG audit remain open.

## CI and release boundary

### Container security and SBOMs, 3 December 2026

Trivy 0.69.3 completed vulnerability and CycloneDX scans for all six Linux images. Every vulnerability report's filesystem layer list matched the locally running image. The figures count scanner findings across packages and binaries. Multiple occurrences can share an advisory. A zero denotes the outcome for the scanned image and advisory database snapshot.

| Image | Critical | High | Medium | Low | Unknown | Critical/high findings with a listed component fix |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Web | 0 | 0 | 0 | 0 | 0 | 0 / 0 |
| API | 0 | 50 | 73 | 78 | 11 | 0 / 0 |
| AI | 0 | 53 | 85 | 85 | 12 | 0 / 0 |
| MongoDB | 1 | 36 | 206 | 10 | 9 | 1 / 36 |
| Prometheus | 4 | 106 | 125 | 11 | 4 | 4 / 102 |
| Grafana | 9 | 159 | 179 | 76 | 6 | 9 / 157 |

The rebuilt web runtime serves Nginx 1.30.8, from Alpine package 1.30.8-r1. The previous scan flagged four critical Nginx findings and one in brotli-libs. The final image excludes that library and the rescan found none of those five. Removing unused Python build tools also cleared the two fixable high findings in vendored wheel and jaraco.context. The API and AI still contain Debian package findings. The final AI report also lists fixes for five medium and one low finding. Both application npm audits and the pinned Python dependency audit reported no known advisories. Those audits cover different inventories from the image scanner.

MongoDB and the monitoring binaries contain compiled dependencies. Trivy lists patched Go standard library releases including 1.24.13 and 1.25.7, and gRPC 1.79.3 for the monitoring images. Grafana findings also list pgx 5.9.0, kin-openapi 0.144.0 and Alpine OpenSSL 3.5.6-r0. A fixed component version does not establish that a particular vendor image ships the fix. Before public deployment, evaluate patched vendor images, verify Mongo upgrade compatibility on a restore copy and rerun the scans. Keep monitoring private. Reachability of each advisory has not been established.

Full package-level findings, scanner-provided fixed versions and SBOMs remain in the ignored `.phase6-scans` directory. Use `ai.runtime.json.json` and `ai.runtime.cyclonedx.json` for AI, and `<service>.audit.json.json` and `<service>.audit.cyclonedx.json` for the other five. Earlier scan files document intermediate images.

### Acceptance audit

| Original acceptance requirement | Classification | Evidence or remaining boundary |
| --- | --- | --- |
| Production-oriented containers, reproducible configuration and core startup | Implemented and verified | Built images, Compose validation, idempotent initialization and health-aware startup on Docker Desktop. Rebuilds fetch available OS security upgrades. Preserve tested image digests for exact rollback. |
| Replica-set transactions, existing functionality, critical end-to-end paths and regressions | Implemented and verified | 46 Node and seven Python tests. Browser covered verified roles, shopping, real image search, both payment paths and handover. Twenty competing buyers yielded one committed reservation. |
| Production configuration and secret handling | Implemented and verified locally | Private Mongo/AI, generated secrets, production validation, test-only mocks, Nginx limits and sanitized logs. Actual institution credentials and external TLS are outside the local deployment. |
| Liveness, readiness and graceful shutdown | Implemented and verified locally | Database interruption yielded 503 readiness with 200 liveness. Controlled service stop/start recovered state. Shutdown stops accepting connections and awaits acquired jobs. Arbitrary host power loss during SMTP acceptance can duplicate an email. |
| Logging, correlation, application metrics and optional monitoring | Implemented and verified | Same request ID found in API and AI logs. Prometheus target up, eight Grafana panels provisioned, internal metrics denied at the public proxy. |
| In-app triggers, authenticated real-time delivery, persistence, recipient isolation, read/unread and preferences | Implemented and verified | Transactional notices, reconnect recovery, counts, owner-only mutations, offer and wishlist settings, authenticated socket and browser notification navigation. See recipient matrix. |
| Transactional infrastructure, buyer/seller templates, persistent jobs, duplicate prevention, retries and commerce independence | Implemented and verified with capture | Atomic outbox, escaped HTML and plain text, stable Message-ID, claim lease, bounded retries, recovery after a worker process exited while holding its claim, and isolated checkout during stalled delivery. |
| Gmail setup documentation and mock automated delivery | Implemented and verified locally | Sender and allowlist guide, offline template preview and capture-based tests. Authorized inbox verification is blocked by an external dependency and deliberately deferred. |
| Backup and restore | Implemented and verified | Fresh authenticated volumes, checksum verification, category readback, pending job, file bytes and media serving with email disabled. |
| CI configured and locally validated | Implemented and verified locally | Pinned workflow, actionlint, equivalent local regression, build and audit checks. GitHub-hosted execution is blocked pending authorized remote execution. |
| Performance measurements and AI failure/recovery | Implemented and verified | Mixed reads, concurrency contention, cold/warm measurements, fallback on AI interruption, stale-item filtering, model and derived-index recovery. |
| Accessibility checks | Implemented and verified on representative states | Axe on desktop home, mobile dark home, order detail and notification workspace. Full screen-reader and cross-device certification remains pending. |
| Container security | Scans implemented and verified; public-release remediation pending | Six completed scans and SBOMs. Residual critical and high findings are detailed above. |
| Deployment and operations documentation | Implemented and locally verified | Single-host setup, environment, rollback, backups, email, alerts, limitations and private monitoring. Public TLS, DNS and external provider integration are implemented in guidance but not fully verified on a live site. |
| Preserve data; avoid purchases, live emails, real-money transactions and unauthorized Git operations | Implemented and verified within this work | Isolated test/restore projects, native demo cold copy, local captures, mock payments, existing Phase 5 checkpoint. Phase 6 remains uncommitted on develop. |

Phase 6 is ready for local review and Phase 7 portfolio preparation. Public release remains gated on the image findings and external operational verification.

### Hosted verification

The GitHub workflow pins actions, limits permissions to reading repository contents, caches dependencies and verified model artifacts, runs lint/build/tests/audits, and validates Compose and image builds. Actionlint checked the workflow locally. GitHub-hosted execution requires a future authorized push or pull request. The local regression suite uses a disposable Mongo process. Production Compose has private data services, no demo payment injection and an explicit disabled-email option. The stack has run locally. Public hosting, DNS changes, live SMTP and provider transactions require separate authorization.
