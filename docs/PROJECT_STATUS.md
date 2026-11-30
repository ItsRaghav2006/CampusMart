# Project Status

Last updated: 1 December 2026 (IST)

## Phase 1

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
