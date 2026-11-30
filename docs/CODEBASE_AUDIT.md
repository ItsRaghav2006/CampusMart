# CampusMart 2.0 Codebase Audit

Audit date: 1 December 2026 (IST). Scope: repository source, Git metadata, manifests, configuration, and safe local diagnostics. This is a source audit, not an end-to-end runtime certification.

## Executive condition

CampusMart is a clean Git worktree containing a compact JavaScript MERN prototype. It demonstrates registration/login, role-gated screens, catalogue moderation, product CRUD, and a simulated order/payment flow. It is not production-ready: no tests, CI, runtime configuration example, deployment artifacts, request validation, resilient error handling, or reliable payment/reservation model exist. The UI is integrated against the current API, but cannot be claimed runnable because dependencies are not installed and no MongoDB/email configuration was supplied.

## Verified inventory

| Area | Verified finding |
| --- | --- |
| Repository | `main` branch; one initial commit; clean worktree at audit start; GitHub remote configured. |
| Backend | Node.js CommonJS, Express 5.2.1, Mongoose 9.2.1, JWT, bcryptjs, Multer, Nodemailer, CORS, dotenv. `backend/server.js` owns app startup and directly connects to MongoDB. |
| Frontend | Vite 5.4.11, React 19.2, React Router 7.13, Axios, React Toastify, plain JSX/CSS. No TypeScript or state/query library. |
| Persistence | MongoDB models: User, Product, Order, Category. Only `User.email` and `Category.name` have declared unique indexes; no explicitly designed query indexes. |
| Auth | Register hashes a password, login signs a one-day JWT, middleware verifies a Bearer token, and admin middleware checks a string role. The client stores token and user data in `localStorage`. |
| UI | Pages exist for public catalogue/details, register/login/profile, listing add/edit, buyer/seller orders, and admin dashboard/users/products/orders/categories. `AuthContext` and `ThemeContext` provide local state. |
| Integrations | Mongo URI, JWT secret, Gmail user/password implied by source. No `.env.example`, payment provider, object storage, WebSocket, queue, Docker, CI, OpenAPI, or deployment configuration. |

## Verified workflow behavior from source

- Anyone may browse approved products with regex keyword, category, sorting, and six-item pagination.
- Authenticated users can submit a listing; it starts `Pending`; admins can approve/reject it.
- A user cannot order their own approved product. A new order marks the product `Sold`; buyer and seller emails are attempted.
- Buyers can view/cancel their orders and call a `simulatePayment` endpoint that marks an order Paid/Completed. Sellers and admins have read screens.
- Product update/delete contains seller ownership checks; product deletion permits admins. Category creation is admin-only.

The above is implementation evidence only; database, email, upload, browser, and concurrency execution were not tested.

## Architecture and maintenance findings

- Controllers mix HTTP handling, business rules, persistence, email, filesystem deletion, and logging. `config/db.js` is unused; `server.js` duplicates connection ownership.
- The original product route put `GET /:id` before `GET /admin/all`. The Phase 1 review confirmed that Express matches the two-segment admin route independently. Phase 1 placed named routes first for clarity and added a regression test for admin access.
- `PUT /products/:id` is registered twice. The first route includes Multer and handles the request; the latter is dead routing configuration.
- `getSellerOrders` loads every order and filters in memory, rather than querying by seller/product. Category counts run one query per category (N+1).
- `phone` is assigned in profile updates but is absent from the User schema, so standard Mongoose strict mode will not persist it. The profile password assignment is not hashed because no pre-save hook exists.
- `updateApprovalStatus` imports email template helpers but never uses them. `productController` imports mail utilities without using them. `console.log(cancelOrder)` and sensitive debug logging remain.
- The client hardcodes `http://localhost:5000/api` and asset hostnames, so non-local deployments cannot be configured without source edits. Some routes lack consistent role protection in the UI, though server authorization remains the actual boundary.

## Security and correctness findings

| Severity | Finding and evidence | Required remediation |
| --- | --- | --- |
| Critical | Updating a profile password saves plaintext (`authController.updateUserProfile`); only registration hashes. | Centralize password hashing in a model hook/service, do not select password by default, add regression tests and password policy. |
| High | Product reservation is a read/check/create/save sequence with no transaction, conditional update, or unique active-order constraint. Concurrent buyers can create competing orders. | Introduce explicit listing state/reservation expiry and atomic conditional update (or Mongo transaction with replica set), plus concurrency tests. |
| High | `simulatePayment` lets any order owner directly mark an order paid; no payment intent, provider verification, webhook signature, idempotency, or event ledger exists. | Replace with a documented sandbox provider workflow and verified idempotent webhook. |
| High | Multer accepts unrestricted size/type, uses original extension, has no error policy, and serves uploads statically. | Enforce file count/size/MIME magic-byte validation, generate safe names, scan/quarantine as appropriate, and use object storage/private delivery. |
| High | Client logs the entire Bearer token (`frontend/src/api/axios.js`). Profile body/file logs can expose personal data. | Remove sensitive logs; adopt redacted structured logging. |
| High | CORS allows all origins; no rate limits, headers, request size limit, CSRF posture, or account-abuse controls exist. | Allowlist configured origins, add security headers, request limits, endpoint-specific rate limits, and threat-model cookie/token choice. |
| Medium | `DELETE /categories/:id` uses authentication but omits `adminOnly`; any authenticated user may delete an unused category. | Add authorization and tests. |
| Medium | Public product details populate and return seller email. | Return a public seller projection; release contact details only through an authorized order/message flow. |
| Medium | Approval status accepts arbitrary values because update validators are not requested; invalid IDs commonly produce 500 responses. | Use schema validation/DTOs, `runValidators`, and centralized error mapping. |
| Medium | JWT claims have no issuer/audience/key rotation or revocation strategy; user existence after token verification is not checked before `next()`. Tokens persist in XSS-readable localStorage. | Define session/token model, robust middleware checks, secrets policy, and CSP/XSS defenses. |
| Medium | User email lacks trim/lowercase normalization and role is an unconstrained string. | Normalize identifiers; enumerate roles; validate all DTOs. |
| Low | Email failure is swallowed, hard-coded local URLs appear in templates, startup mutates categories, and HTTP/database failures are logged raw. | Use configuration, outbox/queue for notifications, migration/seed command, and safe error policy. |

No tracked `.env`, PEM, key, or credential-named file was found. Values in untracked local configuration were deliberately not read or reported.

## Test, dependency, and operations posture

- Backend `test` script deliberately exits with “no test specified”; no test files were found.
- Frontend has lint/build scripts but neither `frontend/node_modules` nor `backend/node_modules` exists. `npm.cmd run lint` and `npm.cmd run build` were attempted and failed because `eslint` and `vite` are unavailable without installed dependencies. PowerShell's `npm.ps1` is also blocked by execution policy; `npm.cmd` is the usable Windows invocation. Dependencies were not installed during this audit.
- Backend has no build script. Its `npm test` script was run and intentionally failed with “Error: no test specified”.
- `node --check` passed for every backend `.js` file. It checks syntax only, not imports, database access, or behavior.
- Installed versions are locked in per-package lockfiles. No dependency audit was run because it would require dependency/registry access and no installation is needed for this planning phase.
- No Docker, CI workflow, license, root README, API contract, test configuration, health endpoint, metrics, or logging configuration is present.

## Migration baseline

Preserve the usable domain concepts and public catalogue UI, but do not carry forward mutable `approval_status` as the order-reservation mechanism. First establish a versioned API, validation, a normalized listing lifecycle, explicit order/payment states, migrations/indexes, and tests. See [ARCHITECTURE.md](ARCHITECTURE.md) and [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md).
