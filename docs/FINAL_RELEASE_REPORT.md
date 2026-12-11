# Final release report

## Publication checkpoint

Proposed version **v1.0.0**, the first portfolio tag. The inspected repository has no local release tags, the backend manifest already declares 1.0.0, and the application is suitable for an initial source showcase after final publication approval. The reference environment is private. Public deployment remains blocked. The owner approved MIT for the original source and the replacement of two images. The root license and both package manifests and lockfiles agree.

The Phase 6.2B changes are present in source. Discovery categories and filters are URL-bound. The assistant uses live catalogue results and comparison controls. Commerce uses participant-scoped routes and the UI exposes contextual actions. Listing forms share one editor, account forms keep password changes separate, and admin tools use role-gated routes and compact tables. Release preparation froze product scope. [Final UI audit](PHASE_6_2B_FINAL_UI_AUDIT.md)

## Verification

| Check | Result |
| --- | --- |
| Node regression | 46 passed, zero failed or skipped with browser, CPU text/vision and load options enabled. Covered authorization, reservation contention, signed mock capture, dispatch, handover and worker recovery. |
| Python | Seven passed. Ruff passed. |
| Application checks | Backend lint, typecheck and build, frontend lint and Vite production build passed. Frontend has no dedicated typecheck script. Vite reported that Discovery is also statically imported. |
| Review environment | The native frontend on 5197, readiness on 5097 and AI liveness on 8097 returned 200. Live text and image paths were exercised in the regression and screenshot sessions. |
| Dependency audits | Both npm lockfiles reported zero advisories. Pinned Python audit reported no known advisories. |
| Workflow | Reviewed the pinned GitHub Actions workflow and ran local equivalents. Docker Compose configuration validated and all three application images built with separate local tags. The isolated production stack returned HTTP 200 for the home route, readiness and the Discovery deep link. No hosted run for this working tree. |

Release Node log lives at `.phase6-scans/release-node.log`. The existing local workflow fixture launches a separate temporary Mongo instance and captured-mail transport.

## Infrastructure triage

Docker Desktop restarted successfully and allowed the installed Trivy scanner to re-read the pinned inventory with its cached advisory database. The original releases reproduced the same critical finding count on the 2 December cache. A second scan used an advisory database refreshed on 11 December UTC. The scan counts package or binary occurrences. They are neither a count of distinct advisories nor a measure of exposed endpoints.

| Original image | Critical | High |
| --- | ---: | ---: |
| MongoDB 8.0 pinned by Compose digest | 1 | 36 |
| Prometheus 3.5.0 | 4 | 106 |
| Grafana 12.3.0 | 9 | 159 |

| Advisory | Affected component and patched floor | Applicability in this stack |
| --- | --- | --- |
| CVE-2025-68121 | Go stdlib in all three images. Go 1.24.13 or 1.25.7 in the affected stable lines. | Requires affected TLS session resumption behavior. The image contains compiled Go code. That alone does not establish use of the affected TLS path. [Go report](https://pkg.go.dev/vuln/GO-2026-4337) |
| CVE-2026-33186 | gRPC-Go in Prometheus and Grafana, fixed in 1.79.3. | Applies to impacted servers using path-based authorization. The checked-in stack does not publish a monitoring gRPC port. Internal reachability and runtime use remain unverified. [Maintainer advisory](https://github.com/grpc/grpc-go/security/advisories/GHSA-p77j-4mvh-x3m3) |
| GHSA-r277-6w6q-xmqw | kin-openapi 0.133.0 in Grafana, fixed in 0.144.0. | Applies to services using the affected validation handler as the authentication boundary under specific configuration. Grafana reachability was not established from the scan. [Maintainer advisory](https://github.com/getkin/kin-openapi/security/advisories/GHSA-r277-6w6q-xmqw) |
| CVE-2026-33815 and CVE-2026-33816 | pgx 5.7.6 in Grafana. The cached scanner lists 5.9.0. | The supplied Grafana configuration uses its built-in SQLite database and provisions Prometheus as a datasource. The two reported package findings require independent reachability review before deployment. [pgx discussion](https://github.com/jackc/pgx/issues/2533) · [Go database](https://pkg.go.dev/vuln/GO-2026-4772) |
| CVE-2026-31789 | Alpine libcrypto3 and libssl3 3.5.4-r0 in Grafana, with scanner fixed packages at 3.5.6-r0. | OpenSSL rates the affected behavior Low and identifies 32-bit platforms. Trivy reported both packages as Critical. This local Linux amd64 deployment differs from the documented affected platform. Retain package remediation and review other advisories. [OpenSSL report](https://mirror.openssl-library.org/news/vulnerabilities-3.6/index.html#CVE-2026-31789) |

### Final release image set

The repository now pins MongoDB 8.0.40, Prometheus 3.13.7 LTS and Grafana 12.4.17 by digest. The original deployments and volumes were left in place. The MongoDB candidate restored an existing two-document synthetic archive and media tar into fresh volumes. Checksums, category API, pending outbox record, and byte-identical WebP delivery passed. Prometheus validated its configuration and all four alert rules. Grafana passed health and served the provisioned eight-panel dashboard from a disposable loopback container. The core production smoke stack used the final images and was stopped after verification. [MongoDB patch notes](https://www.mongodb.com/docs/manual/release-notes/8.0/) ? [Prometheus support policy](https://prometheus.io/docs/introduction/release-cycle/) ? [Grafana support policy](https://grafana.com/docs/grafana/latest/upgrade-guide/when-to-upgrade/)

Trivy 0.69.3 scanned the following images against the database updated 11 December 2026 at 13:30 UTC. Only Critical and High were selected.

The web row records the earlier scan of Nginx 1.30.8-r1. The first hosted build found that Alpine had replaced that package with 1.30.9-r0. The Dockerfile now requires at least 1.30.9-r0 from the same Alpine branch. The earlier scan is evidence for the image actually scanned.

| Image | Critical | High | High records with a listed fix |
| --- | ---: | ---: | ---: |
| MongoDB 8.0.40 | 1 | 38 | 38 |
| Prometheus 3.13.7 | 0 | 0 | 0 |
| Grafana 12.4.17 | 0 | 10 | 10 |
| Release API | 0 | 52 | 6 |
| Release AI | 0 | 55 | 8 |
| Release web | 0 | 0 | 0 |

The single remaining critical occurrence is CVE-2025-68121 in the Go runtime bundled in MongoDB's `/usr/local/bin/gosu` privilege-switching helper. The scanner did not report it against `mongod` itself. The vendor advisory requires an affected TLS session-resumption flow, and the inventory alone does not prove such a flow is reachable in this helper. Keep the finding open until a vendor image removes it or an independent assessment establishes a supported disposition. Review High findings too, including vendor-packaged Go and Alpine components and Debian libc/OpenSSL updates in the app images. Local logs and raw scan records use `.phase6-scans/portfolio-current-*.json`.

The source secret scan reported zero findings. Runtime-artifact checks surfaced only checked-in environment examples. The reference images are ignored, and the publication commands stage only the intended source and documentation paths.

## Deliverables and limits

- [README](../README.md), [architecture diagrams](RELEASE_ARCHITECTURE.md), [demo and startup](DEMO.md), [portfolio talking points](PORTFOLIO.md), [changelog](../CHANGELOG.md) and [asset attribution](THIRD_PARTY_NOTICES.md).
- Nine optimized WebP captures totaling 536,494 bytes in `docs/assets/portfolio/`, taken from the synthetic local demo. README inlines the homepage and assistant and links the remaining captures.
- Known limits include synthetic evaluation, single-host availability, CPU inference, no public operational history, and unverified external inbox and payment-provider behavior. Public deployment remains blocked. The GitHub release is a source publication.

## Targeted publication checks

The approved MIT license and both project package manifests and lockfiles agree. The two replacements were generated from text prompts and documented in [third-party notices](THIRD_PARTY_NOTICES.md). The table photo was replaced in the isolated review uploads. Edge rendered the homepage, Discovery and Shopping Assistant with the replacement art. Hashes confirm that exactly those three portfolio files changed. The homepage was also checked on mobile in dark mode. The frontend production build passed and its hero matched the source asset byte for byte. The 148-path release manifest matched the diff against the proposed base and `git diff --check` passed. The full regression results above describe the earlier release candidate. This checkpoint used targeted checks without rebuilding Docker images.

## Git history and proposed publication sequence

- Local Phase 5 commit `d3379f12030ac1875d487dd4b76250f8c6e9647a` introduced the old collage (blob `9746f86d4a3ec8ae2eaf0546a0e7217713315bd9`). Local `develop` reaches it. The old demo table file was present in an ignored upload directory. Its blob hash `3b4ca82a5f0c0a809d1a5ea7cbcd1694cb688bdd` did not match any object reachable from local refs or reflogs.
- GitHub advertised only `main` at `77c67ec9f23e5e795d5ba02c9280f50dcbd38ae0`. The pull-request-ref query returned no refs and the branch/tag listing returned no tags. The advertised history predates both assets. This check covers advertised refs.
- After approval, create an isolated release worktree on `release/1.0.0` from clean pre-collage commit `d37b22bb97c61d58e880cddf29c1bfbd392924c4`. Apply the reviewed working snapshot using the [exact path manifest](PUBLICATION_MANIFEST.md). The public branch retains the initial commit and four engineering milestones. The original Phase 5 checkpoint and its descendants remain available locally. The release commit includes the Phase 5 UI with the new artwork plus subsequent work.
- Review the staged file list and binary hashes, scan the export, and verify the old blobs are absent from the proposed branch and its ancestry before pushing. Commit as `chore(release): prepare CampusMart v1.0.0`. Push only the reviewed release branch and open a PR to `main`. After hosted checks and review, use a merge commit to retain the approved milestones. Create the annotated `v1.0.0` tag on the reviewed merge commit and use the changelog for the GitHub release.
