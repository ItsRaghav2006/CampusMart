# Project Status

Last updated: 1 December 2026 (IST)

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
