# Operations runbook

Run Compose commands from the repository root with the same private environment and project name on every invocation. Use `docker compose --env-file .env.production -p campusmart ps -a` for status and `logs --tail 100 api ai mongo-init` for diagnosis. Keep raw logs and environment output private. A failed mongo-init must complete before the API starts. Verify the replica key volume and credentials match the database. Reusing a database with newly generated passwords requires operator-managed rotation.

Public probes are /health/live and /health/ready. Readiness requires a responsive primary connection. Search can return catalogue results during AI outages. Visual search reports unavailability. Missing model revisions or unreadable SQLite files require restoring the pinned model mounts and rebuilding the derived index. With AI stopped, archive damaged index files for diagnosis and point DISCOVERY_DB to a new writable path. Start AI and allow the API reconciliation cycle to repopulate it. Existing search documentation describes reconciliation and model checksums.

Internal /metrics requires METRICS_INTERNAL=true. Nginx denies public access. Request histograms use route templates, HTTP method and status. AI round-trip timing includes network, queueing and model work. The inference_seconds histogram measures time inside ONNX sessions using an internal Server-Timing response header. The availability gauge reflects the last attempt. The pending-email gauge counts queued, deferred and leased jobs. Event counters include catalogue fallback, database errors, checkout conflicts, payment verification failures and worker failures. JSON logs include service, timestamp, request ID, route, method, status and duration. Search terms, SMTP payloads, tokens and message bodies are excluded. Avoid enabling Nginx default access logs or Uvicorn access logs that record full URLs.

```powershell
$m = @('compose','--env-file','.env.production','-p','campusmart','-f','compose.yaml','-f','ops/monitoring.yaml','--profile','monitoring')
docker @m up -d prometheus grafana
docker @m stop grafana prometheus
```

Prometheus binds to loopback 9196 and Grafana to 3196. Sign into Grafana as admin with GRAFANA_PASSWORD. The provisioned CampusMart dashboard shows throughput, errors, p95 duration, AI availability and round-trip latency, email backlog and event counts. Alerts evaluate locally. No external receiver is configured.

## Backup and recovery

Schedule backups during a maintenance window. The script stops the API and its workers while taking a logical Mongo archive and upload tar, then restarts the API. Quiesce any external database or upload writers yourself. Protect archives like the live database. Store encrypted copies off-host and retain separate secrets and model revisions. The restore deliberately rebuilds derived AI state. It preserves notices, pending email jobs and application indexes.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ops/Recovery.ps1 -Action Backup -Project campusmart -EnvironmentFile .env.production -BackupDirectory D:\PrivateBackups\campusmart-001
powershell -NoProfile -ExecutionPolicy Bypass -File ops/Initialize-Environment.ps1 -Path .env.restore -Origin https://recovery.invalid -Port 8187
powershell -NoProfile -ExecutionPolicy Bypass -File ops/Recovery.ps1 -Action Restore -Project campusmart-restore-001 -EnvironmentFile .env.restore -BackupDirectory D:\PrivateBackups\campusmart-001
docker compose --env-file .env.restore -p campusmart-restore-001 up -d --build --wait
```

Restore only operator-controlled archives. The script verifies checksums, requires disabled email, refuses populated targets and uses a new project and volumes. Reconcile actual provider payments and SMTP acceptance separately before switching traffic or releasing restored jobs. An older backup can contain a pending copy of an already accepted email. Never enable real credentials during a drill. Recovery time and tolerable data loss depend on data size, storage and schedule.

Use `npm.cmd --prefix backend run db:indexes` against the intended configured database before an approved `-- --apply`. On Compose use `docker compose ... exec api node scripts/indexes.js`. Index creation can consume disk and CPU. Review unique-key collision counts before applying. Account case-folding, commerce allocation and webhook uniqueness retain prior integrity constraints. The new notice indexes serve unread recipient queries and outbox claim ordering.
