# Local performance evidence

## Mixed reads and contention

The 2 December 2026 run used a Windows 11 laptop with a Core i5-13420H and approximately 16 GB of RAM. Node 24 served the API on loopback against the suite's disposable single-member MongoDB replica set. The catalogue contained 36 synthetic listings. Each row covers 84 requests distributed evenly across readiness, categories, product detail, catalogue search, trending recommendations, authenticated orders and notifications. The mix used fallback search with AI disabled in this part of the suite. Separate tests exercised real inference. Container builds and scans shared the host during testing.

| Concurrent clients | Seconds | Requests/s | p50 ms | p95 ms | p99 ms | HTTP errors | Node CPU ms | Node RSS MiB |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 1.651 | 50.9 | 19.03 | 33.54 | 40.90 | 0 | 610 | 212 |
| 4 | 0.462 | 181.9 | 20.33 | 37.21 | 48.87 | 0 | 578 | 208 |
| 8 | 0.492 | 170.9 | 41.61 | 75.13 | 89.25 | 0 | 563 | 227 |

Throughput peaked at four clients in this short sample. Requests at eight clients had roughly twice the p95 latency. CPU and memory cover the Node test/API process, including its load driver. Small fixtures, local storage and short bursts limit extrapolation. There is no production concurrency rating. In a separate write-contention check 20 distinct buyers competed for one listing and precisely one order committed. A deliberately suspended fake SMTP delivery remained pending while a separate checkout completed and both recipient jobs committed.

Real FastAPI hybrid search through Express took 39.80 ms for the first query after index sync and a median of 30.42 ms for the next 11. These totals include retrieval, database eligibility checks and HTTP. The Phase 3 and 4 labelled evaluation results continue to describe retrieval quality. The ranking algorithms were preserved.

To reproduce, set CAMPUSMART_LOAD_TEST, CAMPUSMART_BROWSER_SMOKE, CAMPUSMART_AI_TEST and CAMPUSMART_VISION_TEST to 1 and run `npm.cmd --prefix backend test`. Read LOAD, AI_BENCH and NOTICE_PLAN in the output. The harness allocates its own Mongo data directory and refuses to use the preview database.

## Frontend delivery

Route splitting moved commerce, intelligence, authentication and administration code out of the entry bundle. The earlier Phase 5 entry weighed 142.23 kB gzip. The Phase 6 build measured 127.12 kB for the entry and 9.38 kB for CSS. Other chunks load on navigation. Fonts and the 136,148-byte campus image remain local.

Run `node backend/scripts/measure-pages.js http://127.0.0.1:8186` against the isolated production bundle. The script uses fresh Edge contexts at 1440 and 390 pixels, a 900-pixel viewport, no artificial throttling and browser PerformanceObserver entries. The production drill catalogue contains a category and no active listings. Results depend on content, caches and other host activity. These are synthetic browser measurements.


| Local page | Viewport width | Largest contentful paint ms | Cumulative layout shift | Window load ms |
| --- | ---: | ---: | ---: | ---: |
| Home | 1440 | 956 | 0.112 | 489 |
| Discovery | 1440 | 792 | 0 | 417 |
| Home | 390 | 512 | 0.096 | 338 |
| Discovery | 390 | 860 | 0 | 197 |

These are single cold-browser-context samples against the final production bundle during local verification. The empty-catalogue homepage's loading placeholder and final empty state have different heights. Desktop home still showed a measurable shift. No real-user or field performance data was collected.

A separate fresh Python process loaded the encoder and its imports in 314.6 ms. Its first one-item CPU embedding took 3.2 ms and the median of 11 subsequent encodes was 1.4 ms. Model files were already present in the operating system cache. This measurement excludes browser, HTTP, database and text ranking costs.
