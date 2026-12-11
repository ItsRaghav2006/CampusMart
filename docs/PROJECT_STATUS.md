# Project Status

Last updated 12 December 2026 (IST)

## Final release preparation

- [x] Confirm source and isolated demo health.
- [x] Run 46 Node and seven Python tests, local lint/build and dependency audits.
- [x] Capture nine portfolio views and prepare README, diagrams, demo, interview guide and proposed publication commands.
- [x] Restore Docker scanning, pin validated MongoDB and monitoring updates, and verify the rebuilt core stack on a synthetic restore. The final image set has one scanner-critical occurrence in MongoDB?s bundled Go helper.
- [x] Apply the approved MIT license, replace the unverified review imagery, and refresh the three affected portfolio screenshots.
- [ ] Approve GitHub publication and run hosted CI on the proposed release branch. Public deployment remains gated.

The owner approval checkpoint and evidence are in [Final release report](FINAL_RELEASE_REPORT.md). No Git publication operations were performed.

## Phase 6.2B final application-wide UI audit

- [x] Recovered the existing isolated review, inventoried routes and captured desktop/light and mobile/dark baselines with buyer, seller and admin sessions.
- [x] Consolidate shared navigation, semantic tokens, shopping, messaging and order layouts.
- [x] Refine seller, account, authentication and admin workspaces.
- [x] Inspect the final renders and resolve the discovered table layout, accessibility and regression issues.

Baseline artifacts are in `.phase6-2b-review/final-audit/before`. Final evidence covers 39 states, 780 layout checks, 78 axe checks, 46 passing Node tests and seven passing Python tests. Review remains on port 5197 pending owner approval. [Final UI audit](PHASE_6_2B_FINAL_UI_AUDIT.md)

## Phase 6.2B.1 shopping redesign

The assistant, image search, discovery and product details now have reference-driven React layouts. The assistant uses a navigation rail, conversation panel and live recommendations. Visual search and discovery use left-side filters and dense results panels. Product details uses a square gallery, purchase actions, seller/pickup sidebar and information tabs. Shared navigation now highlights the current destination and puts the unread count on the bell. The approved homepage composition is preserved.

The isolated review remains at http://localhost:5197/login. Phase 6.2B.1 changes are frontend-only. The full regression run passed 46 Node tests including the browser workflow and real CPU AI paths. Frontend lint, production build and Git whitespace checks passed.

Edge captured 16 states at 1672 by 941 for assistant, 1536 by 1024 for the other three desktop views, and 390 by 844 for mobile. Light and dark modes had no horizontal overflow. The ignored .phase6-2b-review/shopping directory contains the final PNGs, four side-by-side reference comparisons and mobile contact sheet. Review corrected the duplicate navigation highlight, filter density, contrast on the lavender assistant banner and the desktop composer position.

Remaining visual differences reflect real listing data and existing capabilities. The live site uses its campus illustration and catalogue photos in the editorial areas. Results can have fewer cards or use photo placeholders. The available condition and pickup details come from the catalogue. The reference's illustrative match modes, campus counts and pickup hours are omitted. Visual acceptance remains with the user.

## Phase 6.2 local product refinement

The isolated product review runs on port 5197 with a separate database, mock payments and captured mail. Findings, product changes and verification are recorded in [Phase 6.2 product refinement](PHASE_6_2_PRODUCT_REFINEMENT.md). Phase 6 and 6.2 remain uncommitted. The full local run passed 46 Node.js and seven Python tests. Edge captured 34 page states with no findings in the selected axe rules, and the six-width light/dark overflow sweep passed. The existing infrastructure advisories still block public deployment.

## Phase 6 local acceptance

The authorized Phase 5 checkpoint on develop is d3379f12030ac1875d487dd4b76250f8c6e9647a. Phase 6 remains unstaged. The user-supplied reference PNG remains local pending redistribution rights.

All 46 Node tests and seven Python tests passed. The expanded browser workflow now verifies registration, separate buyer/seller sessions, moderation-role restrictions, listing creation, offers, cash and signed mock checkout, delivery selection, handover, review, real visual search, notification links, persisted preferences and accessibility. Lint, type checks, builds, workflow validation and dependency audits passed. Windows recovery testing exposed a SQLite connection leak after a damaged index failed to open. The fix allows an operator to quarantine the file and rebuild from Mongo.

Production-style verification runs on 8186 under campusmart-p6-check. Authenticated Mongo, API, Nginx and AI passed health checks. Prometheus and Grafana exposed loopback-only data and the eight-panel dashboard. A database interruption returned liveness 200/readiness 503 and recovered. AI downtime produced catalogue fallback. The isolated backup restored successfully on 8187 with its category, pending job and upload intact. The native populated review at localhost:5196 was restarted using a cold copy after the host stopped its preview processes. The original Phase 5 files were preserved.

The final handoff verified all six image scans and SBOMs against the running images. The web image had zero reported findings. Fourteen critical findings remain across MongoDB and the monitoring images. A second isolated restore served a 24-by-24 WebP byte-for-byte and recovered the pending email job. A worker process exited after claiming mail, and its replacement recovered the job after lease expiry. Two focused Node reruns passed, covering this worker interruption and notification-page accessibility. The native API and AI were restarted with redirected logs and capture-only mail delivery for the demo.

The detailed implementation, release gates, performance results and operations commands are in [Phase 6 production engineering](PHASE_6_PRODUCTION_ENGINEERING.md). Final security evidence lives in ignored .phase6-scans. Private environment files, captured mail, model caches, backups and SBOMs stay outside Git. The accountable next step before a public release is review of the residual image advisories, hosted CI and institutional TLS, mail and provider configuration. No live email, money movement, public release, Phase 6 commit or push took place.

## Phase 5 UI and UX

The authorized Phase 4 checkpoint is `d37b22b`. Phase 5 introduces shared brand tokens, a reference-led homepage, responsive catalogue cards and filter dialogs, listing details, a role-aware header, and coordinated commerce, seller, administrator, and account screens. The new MongoDB replica set and AI index used for preview are isolated. Phase 5 is in the working tree. [Design, checks, screenshots and limitations](PHASE_5_UI_UX.md)

Local verification passed 40 Node tests with the browser and real AI flags enabled, and six Python tests. Backend lint, type check and build, frontend lint and build, Ruff and Git whitespace checks passed. Both npm audits reported zero known vulnerabilities. Direct PyPI checks reported no active advisories for the 56 pinned Python releases. Headless Edge verified the homepage at all six requested widths and exercised the light and dark theme, modal keyboard dismissal, and key buyer, seller and administrator workflows. A complete accessibility audit remains release work.

## Phase 4 implementation checkpoint

**Phase 4 complete for the local pilot.** Phase 3 checkpoint `047d5c1` passed all 35 Node and 5 Python tests before commit. Phase 4 remains uncommitted. Verified shopping tools, listing assistance, asking-price comparisons, seller analytics, admin trust review and actual CPU visual search are available. All 39 Node tests and 6 Python tests passed, including isolated FastAPI/model, MongoDB and Edge workflows. Backend lint, type-check and build, frontend lint and build, Ruff, and Git whitespace checks passed. A category collision found in verification was corrected with whole-word matching.

The frontend lockfile received a compatible cross-spawn security update. Both npm audits finished with zero known vulnerabilities. Direct PyPI release checks reported no active advisories across 56 pinned Python packages. The Phase 3 synthetic retrieval and recommendation quality metrics reproduced. Real product photos and student shopping judgments remain outstanding for a broader rollout. Provider protocol and fallback were tested with fixtures. An installed optional LLM was not evaluated. [Phase 4 commands, measurements and limitations](PHASE_4_MARKETPLACE_INTELLIGENCE.md)

## Phase 3 implementation checkpoint

Phase 2 checkpoint `90831ed` includes the development-only loopback demo checkout. Its 31 regressions passed and the isolated demo services were stopped. Demo database files were preserved. User feedback identifies an outdated appearance, overly simple layouts and an inconsistent visual theme. The full UI/UX redesign is scheduled for Phase 5.

**Phase 3 complete for the local pilot.** Implemented quantized CPU inference, transactional SQLite indexing, three retrieval modes, personal and cold-start recommendations, real catalogue suggestions, and Express eligibility revalidation. Semantic search recorded NDCG@10 of 0.9192 against BM25 at 0.7625 and hybrid at 0.9012 across 83 synthetic queries. Personalized top-ten hit rate was 0.5556 against popularity at 0.0707. [Full metrics, limitations and commands](PHASE_3_AI_DISCOVERY.md)

Verification on isolated data passed 35 Node tests with the AI and browser flags enabled and five Python tests. The Node suite included all 31 Phase 2 regressions, Edge search-to-checkout, stale ID filtering, timeout recovery, real FastAPI inference, and the synthetic seeder's refusal to write into a populated database. Backend lint/type-check/build, frontend lint/build, Ruff and Git diff checks passed. Both npm audits reported zero known vulnerabilities. Application Control blocked the pip-audit executable. Direct PyPI advisory checks found no active advisories for all 55 pinned releases. The production frontend bundle omits the mock payment control and production application initialization rejects injected payment providers.

Phase 3 was subsequently approved and checkpointed. An independent relevance set with student judgments and concurrent-load measurements are the next validation steps before a broader rollout.

## Phase 2 status

- [x] Local Phase 1 checkpoint `9e52334` on develop. Phase 2 remains in the working tree.
- [x] Atomic allocation, signed sandbox events, physical handover, messaging, offers, wishlist, notifications, reviews and disputes have backend and frontend implementations.
- [x] All 18 foundation regressions and 13 commerce integration tests passed against disposable data. Twenty competing verified students produced one committed reservation and nineteen HTTP 409 responses. Two accepted offers produced one redeemed offer and one committed order.
- [x] Edge exercised listing → Buy Now → marketplace → cash confirmation. Startup checked required indexes on an isolated populated database and rejected a missing commerce index. Signed refund processing and recovery from a missed capture passed with the mock provider.
- [x] Operator setup, migration diagnostics, API contracts, state machines and verification are documented. Phase 2 is complete for the local, test-mode scope and ready for review. Phase 3 discovery work can begin with the catalogue and activity schema. Retention, consent and a judged evaluation set should be addressed before training on real activity.

| Command from repository root unless indicated | Result |
| --- | --- |
| `npm.cmd --prefix backend test` | 31 passed, 0 failed, 0 skipped. Includes server startup, replica-set transactions, socket delivery, rollback, reconciliation, handover and authorization. |
| `npm.cmd --prefix backend run lint`, `npm.cmd --prefix backend run typecheck`, `npm.cmd --prefix backend run build` | All passed. |
| `npm.cmd --prefix frontend run lint`, `npm.cmd --prefix frontend run build` | Both passed. The frontend package has no standalone test or type-check script. |
| From backend, `$env:CAMPUSMART_BROWSER_SMOKE='1'` then `node --test --test-name-pattern="browser reserves" test/foundation.test.js` | One additional headless Edge test passed, using Vite, Express, a verified fixture session and fresh MongoDB. |
| `npm.cmd --prefix backend audit`, `npm.cmd --prefix frontend audit` | Both reported zero known vulnerabilities. |
| `git diff --check` and filename-only credential pattern scan of modified and new files | Passed. No matching private-key headers, credential-bearing MongoDB URIs, live Razorpay, AWS access key or GitHub token patterns. |

Tests did not connect to an existing application database. Live SMTP delivery and an actual Razorpay test-dashboard checkout/webhook round trip remain unverified. Refunds are tracked from provider evidence. An operator must handle actual provider-side refund actions and review exceptional captures. Socket delivery and rate limiting target a single API process. [Commerce design and contracts](PHASE_2_COMMERCE.md) · [Local setup and sandbox walkthrough](LOCAL_DEVELOPMENT.md)

## Historical Phase 1 checkpoint

**Complete under the Phase 1B scope.** The repository is ready for Phase 2 development. Public deployment and payment enablement remain outside this milestone.

- API hardening covers strict body, query and ID validation, role and ownership checks, Helmet, an origin allowlist, request size and rate limits, and structured logs with safe error responses. Public listing details omit seller email and hide pending or rejected listings from non-owners and non-admins.
- Accounts use bcrypt, current-password checks, expiring JWTs and session invalidation on credential changes. Campus verification and legacy password reset use hashed, single-use email tokens and resend limits. Existing users retain their records. Verification is required for buying, listing and administration.
- Uploads accept one supported image per request, validate signatures and decoded pixels, and write normalized WebP files only after validation and authorization. A failed database write removes its new file. Client payment confirmation remains disabled.
- Startup validates configuration and checks MongoDB and the account index. The frontend uses a configured API endpoint and offers verification and reset screens. JavaScript remains the main language and TypeScript covers the structured logger.

## Verification

| Check | Result |
| --- | --- |
| Backend `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` | Passed |
| Backend `npm.cmd test` | 18 passed, 0 failed, 0 skipped. Includes HTTP and MongoDB integration, simulated failures, and startup on a fresh disposable database |
| Frontend `npm.cmd run lint`, `npm.cmd run build` | Passed. Frontend tests and type checks are not configured |
| Backend and frontend `npm.cmd audit --fetch-retries=0` | Both reported 0 vulnerabilities |
| `git diff --check` | Passed |

Vite 7 and Nodemailer 10 replace versions with unresolved security advisories in their original release lines. Mongoose, Multer, Axios, React Router and transitive dependencies received compatible fixes. Node's watch mode replaces nodemon and removes its vulnerable minimatch dependency.

## Compatibility and next phase

Verification ran with local MongoDB, a mocked mail adapter, and the development mailbox. Live SMTP delivery was not exercised. No existing database records were changed. See [local development](LOCAL_DEVELOPMENT.md) for configuration, running the suite, and preflighting the case-insensitive email index when using an existing database.

Phase 2 owns the race between creating orders and updating listings, atomic reservations and expiry, Razorpay sandbox checkout, and verified webhook processing. Keep the disabled payment endpoint disabled until that trusted flow exists. Rate limits are per process. The browser still stores its Bearer session in local storage. CI/CD, Redis, background workers, a full TypeScript migration, WebSockets, AI and public deployment remain deferred.
