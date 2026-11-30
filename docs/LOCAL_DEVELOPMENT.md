# Local development

Use Node.js 24, npm, and a local MongoDB Server 8.x installation. Commands below use `npm.cmd` so they work in PowerShell when the `npm.ps1` shim is blocked.

1. Run `npm.cmd ci` in both `backend` and `frontend`.
2. Copy each package's `.env.example` to `.env`. Generate a backend secret with `node -p "require('node:crypto').randomBytes(32).toString('hex')"` and put it in the private backend file. Set `MONGO_URI` to a local database you intend to use. Set `CAMPUS_EMAIL_DOMAINS` to a comma-separated list of exact domains. The example domain works with the local mailbox.
3. Start MongoDB locally. In `backend`, run `npm.cmd run dev`. The default API is `http://127.0.0.1:5000`. Use `npm.cmd run db:seed` for optional demo categories in a local `campusmart_*` development database, or add categories through an administrator account.
4. In `frontend`, run `npm.cmd run dev` and open `http://localhost:5173`. If you change the browser origin, update `APP_ORIGIN` and `CORS_ORIGINS` in the backend environment.

Register using an allowed domain. With `MAIL_MODE=local`, identity links are written to private JSON files under `backend/.mail/`. Open the link from the newest matching message and confirm. Keep the mailbox private and clear old messages periodically. The API serves only validated image names from the configured upload directory. Production requires HTTPS origins and SMTP with TLS. Set `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM` and, if required, `SMTP_USER` and `SMTP_PASSWORD`.

### Checks

Backend: `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build`, `npm.cmd test`, `npm.cmd audit`. Use `MONGOD_BINARY` if `mongod` is outside PATH. The tests launch their own loopback MongoDB with a temporary data directory, inject an in-memory mail mock, and also exercise the local mail transport during startup smoke testing. They ignore the app's `.env` and clean up their disposable directory. Frontend: `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd audit`.

For example, to select the MongoDB binary in PowerShell:

```powershell
$env:MONGOD_BINARY = 'C:\Program Files\MongoDB\Server\8.3\bin\mongod.exe'
npm.cmd test
```

### Existing database

Fresh databases provision indexes during startup. Before booting against a populated database, back it up and review `npm.cmd run db:indexes` on the intended connection. This inspection reports collision counts and never prints addresses. If the dry run reports zero groups, an operator can provision indexes with `npm.cmd run db:indexes -- --apply`. The command creates indexes without changing existing records. If it reports collisions, resolve account ownership through a controlled review before provisioning the unique index. Existing whitespace-padded or malformed addresses can also require operator review.

Existing accounts retain their IDs, roles, email addresses and order history. Legacy plaintext credentials cannot sign in. The account owner can request a reset at `/request-password-reset` and follow the link sent to the recorded mailbox. If access to that mailbox is lost, use a manual identity review. Review access to backups that may still contain old credentials. Users with older signed tokens must sign in again. Existing administrators verify their configured campus email before moderating. For a fresh local demo, establish the first administrator through a trusted local database operator after the account verifies. The promotion HTTP endpoint requires an existing verified administrator.

Old image references are retained. Legacy timestamp filenames for valid JPEG, PNG or WebP images up to 3 MiB continue to be served after re-encoding. Other files need inspection before reuse. Uploads are public by design, so they should contain only intended marketplace images.
