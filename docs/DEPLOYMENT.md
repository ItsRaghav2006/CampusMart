# Single-host deployment

Run from the repository root with Docker Engine and Compose. The verified host has an i5-13420H and approximately 16 GB RAM. Reserve disk for image build caches, models, uploads, database growth and independent backups. A smaller minimum host has not been measured. Docker Engine administrators can read container environments and persistent data. Restrict host login, Docker access and private environment files to operators.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ops/Initialize-Environment.ps1 -Origin https://market.example.edu
$c = @('compose','--env-file','.env.production','-p','campusmart')
docker @c config --quiet
docker @c build
docker @c up -d --wait
docker @c ps
curl.exe -fsS http://127.0.0.1:8186/health/ready
docker @c stop
```

Choose your own HTTPS origin. The script creates random, independent database, JWT, AI and Grafana secrets once. It refuses an existing file. Restrict its ACL and back it up separately. Use hex passwords for Compose Mongo URI interpolation. Keep the public origin fixed for account links. Native development uses backend/.env and frontend/.env per LOCAL_DEVELOPMENT.md. Tests construct their own configuration, data directory, payment adapter and mailbox.

Acquire the pinned models using the two acquisition scripts in the Phase 3 and 4 guides before starting AI. Compose mounts only the model directories read-only and keeps the mutable SQLite index in its own volume. MiniLM and DINOv2 use CPU. API startup requires an authenticated replica-set primary and indexes. Optional AI can recover independently. Disabled email permits infrastructure checks. Account verification and password recovery require working SMTP for a real pilot. Review the outbox before enabling a sender.

Nginx serves the production SPA and forwards API, uploaded media, health and Socket.IO over the private Compose network. The API trusts one proxy hop. Nginx replaces forwarded client addresses. The sole published core port binds to loopback. For a separately authorized deployment, point the institution's DNS at the host, terminate HTTPS on a managed host reverse proxy with a renewable certificate and proxy to loopback 8186. Forward WebSocket upgrades. Apply HSTS at the TLS boundary after validating renewal. In a double-proxy setup the inner proxy sees the host proxy address. Configure trusted real-IP sources explicitly before relying on per-client limits. Do not publish Mongo, AI or the API port.

Cash and recorded direct UPI use existing participant confirmation. To exercise the Razorpay sandbox, put the three test-provider secrets from backend/.env.example in the private Compose environment and register the signed webhook at the public HTTPS /api/payments/webhook endpoint only with separate authorization. The API accepts test-prefixed keys. Enabling production money movement requires separate provider onboarding, implementation review and verification.

For an upgrade, take and validate a backup, record the Git and built image digests, build candidate images and smoke-test them on a separate project. Check database index preflight before applying new indexes. Roll back by selecting the previous compatible images and recreating application containers against the same volumes. If a migration changes compatibility, restore into a fresh project first. Never use down -v for routine maintenance. A single replica member enables transactions but provides no host failover. Multiple instances would require coordinated timers, distributed rate limits and Socket.IO room routing, redundant Mongo members, shared media storage and an alternative to the one-writer SQLite index.

Review the [verified image inventory and public release gates](PHASE_6_PRODUCTION_ENGINEERING.md) before selecting deployment images.
