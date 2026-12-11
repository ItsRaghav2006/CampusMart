# Local development

For loopback browser writes through the container stack, use a dedicated project, generated private environment and free WEB_PORT. Run `docker compose --env-file .env.local -p campusmart-local -f compose.yaml -f ops/local.yaml up --build -d --wait`. The override enables matching loopback origins and writes mail to a private capture volume. Keep the production project on its configured HTTPS origin. Integration and load tests start their own temporary native replica set.

For the isolated Compose environment, use [Deployment](DEPLOYMENT.md). Native development uses local mail capture. SMTP requires explicit configuration and a single authorized development recipient. [Notifications and email](NOTIFICATIONS_AND_EMAIL.md)

For the Phase 5 UI review, see the [design and browser verification guide](PHASE_5_UI_UX.md). Use a dedicated local database and the test-mode payment adapter when testing checkout. Set `CAMPUSMART_SCREENSHOTS` to an ignored local directory to capture the Edge smoke run.

For Phase 4, open `/intelligence` with a verified account. Seller draft assistance is also available in the listing form. Visual search requires the pinned image model and `VISUAL_SEARCH=true`. The deterministic shopping and listing tools work without LLM credentials. [Visual model setup, provider configuration and Phase 4 verification](PHASE_4_MARKETPLACE_INTELLIGENCE.md)

For the optional Phase 3 service, follow the Windows setup and pinned model acquisition steps, then start Express with the same discovery URL and private token. The new page is `/discover`. Catalogue browsing and commerce work with discovery disabled. The reproducible evaluation, seeded database guard and real-model integration test commands are in the [discovery runbook](PHASE_3_AI_DISCOVERY.md).

Use Node.js 24, npm, and a local MongoDB Server 8.x installation. Commands below use `npm.cmd` so they work in PowerShell when the `npm.ps1` shim is blocked.

1. Run `npm.cmd ci` in both `backend` and `frontend`.
2. Copy each package's `.env.example` to `.env`. Generate a backend secret with `node -p "require('node:crypto').randomBytes(32).toString('hex')"` and put it in the private backend file. Set `MONGO_URI` to a local database you intend to use.
3. Start MongoDB locally. In `backend`, run `npm.cmd run dev`. The default API is `http://127.0.0.1:5000`. Use `npm.cmd run db:seed` for optional demo categories in a local `campusmart_*` development database, or add categories through an administrator account.
4. In `frontend`, run `npm.cmd run dev` and open `http://localhost:5173`. If you change the browser origin, update `APP_ORIGIN` and `CORS_ORIGINS` in the backend environment.

Register with a synthetic personal address. With `MAIL_MODE=local`, identity links are written to private JSON files under `backend/.mail/`. Open the link from the newest matching message and confirm. Keep the mailbox private and clear old messages periodically. The API serves only validated image names from the configured upload directory. Production requires HTTPS origins and SMTP with TLS. Set `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM` and, if required, `SMTP_USER` and `SMTP_PASSWORD`.

### Checks

Backend: `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build`, `npm.cmd test`, `npm.cmd audit`. Use `MONGOD_BINARY` if `mongod` is outside PATH. The tests launch their own loopback MongoDB with a temporary data directory, inject an in-memory mail mock, and also exercise the local mail transport during startup smoke testing. They ignore the app's `.env` and clean up their disposable directory. Frontend: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd audit`.

For example, to select the MongoDB binary in PowerShell:

```powershell
$env:MONGOD_BINARY = 'C:\Program Files\MongoDB\Server\8.3\bin\mongod.exe'
npm.cmd test
```

### Phase 2 replica set and checkout

For a fresh development instance, choose a new empty directory and an unused port. Run these commands in separate terminals, leaving mongod running. The example uses 27018 to keep an existing MongoDB installation isolated.

```powershell
$commerceData = Join-Path $env:TEMP ("campusmart-dev-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $commerceData
mongod --replSet campusmart --dbpath $commerceData --bind_ip 127.0.0.1 --port 27018
```

```powershell
mongosh 'mongodb://127.0.0.1:27018/admin?directConnection=true' --eval 'rs.initiate({_id:"campusmart",members:[{_id:0,host:"127.0.0.1:27018"}]})'
```

Set `MONGO_URI=mongodb://127.0.0.1:27018/campusmart_dev?replicaSet=campusmart` in the private backend environment. Wait for a writable primary. Set `CHECKOUT_MINUTES` and `FULFILLMENT_DAYS` as needed. Create an active public pickup location under Marketplace → Administration. Verify two student accounts, publish and approve a listing, then reserve with the buyer. The seller can accept a proposed time, mark ready, and verify the buyer's single-use code after both parties record cash or direct UPI payment.

For the optional provider demonstration, set the private backend variables `RAZORPAY_KEY_ID` (test prefix), `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET`. In the Razorpay **test** dashboard configure an HTTPS webhook to the development API at `/api/payments/webhook` for `payment.captured`, `payment.failed` and `refund.processed`. A provider cannot call a loopback address. Use an authorized reachable test endpoint for this manual check. Restart the API, reserve a listing, select Razorpay test checkout and complete a test payment. Compare the provider order ID, amount, currency and captured status with Marketplace. Replay the dashboard event, then exercise a failed payment and a test refund. Check inventory and the admin payment review after each. Checkout dismissal leaves the hold until cancellation or expiry. Live keys, real charges, seller settlements and escrow are outside this implementation.

The automated suite uses an isolated replica set and mock provider. From `backend`, run the separate browser test with Edge installed. Set `BROWSER_BINARY` to select an alternative Chromium executable.

```powershell
$env:CAMPUSMART_BROWSER_SMOKE='1'
node --test --test-name-pattern="browser reserves" test/foundation.test.js
Remove-Item Env:CAMPUSMART_BROWSER_SMOKE
```

### Existing records and index preflight

Fresh databases provision indexes during startup. Before booting against a populated database, back it up and review `npm.cmd run db:indexes` on the intended connection. This inspection reports collision counts and never prints addresses. If the dry run reports zero groups, an operator can provision indexes with `npm.cmd run db:indexes -- --apply`. The command creates indexes without changing existing records. If it reports collisions, resolve account ownership through a controlled review before provisioning the unique index. Existing whitespace-padded or malformed addresses can also require operator review.

Existing accounts retain their IDs, roles, email addresses and order history. Legacy plaintext credentials cannot sign in. The account owner can request a reset at `/request-password-reset` and follow the link sent to the recorded mailbox. If access to that mailbox is lost, use a manual identity review. Review access to backups that may still contain old credentials. Users with older signed tokens must sign in again. Existing administrators verify their email address before moderating. For a fresh local demo, establish the first administrator through a trusted local database operator after the account verifies. The promotion HTTP endpoint requires an existing verified administrator.

Old image references are retained. Legacy timestamp filenames for valid JPEG, PNG or WebP images up to 3 MiB continue to be served after re-encoding. Other files need inspection before reuse. Uploads are public by design, so they should contain only intended marketplace images.

The populated isolated demo is available at [the local login page](http://localhost:5196/login). The separate [Compose readiness endpoint](http://127.0.0.1:8186/health/ready) checks the production-style stack.

Personal and institutional addresses can register. Verification proves inbox ownership. Campus affiliation is optional and self-reported. The Phase 6.2 review uses an isolated copy on port 5197.
