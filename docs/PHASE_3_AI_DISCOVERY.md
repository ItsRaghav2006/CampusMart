# Campus discovery

## Architecture and ownership

```mermaid
flowchart LR
 React -->|Search, suggestions, recommendations| Express
 Express -->|Authoritative listings and activity| MongoDB
 Express -->|Public catalogue snapshots| FastAPI
 Express -->|Query or weighted product IDs| FastAPI
 FastAPI -->|CPU ONNX embeddings| SQLite
 FastAPI -->|Ranked IDs| Express
 Express -->|Revalidated cards| React
```

FastAPI has no MongoDB credentials. A separate bearer secret and a loopback listener protect its endpoints. Run one service and one Express synchronizer per catalogue. Keep a separate SQLite file for each database. At this pilot size an exact dot-product scan over resident vectors avoids an additional vector server. SQLite persists metadata and 384-dimensional float32 vectors. The model is the pinned quantized ONNX export of all-MiniLM-L6-v2. Both queries and listings use plain English text, attention-masked mean pooling and L2 normalization. The service uses two CPU threads, batches of 32 and a 128-token limit. No GPU runtime is required. [Upstream model card](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) · [ONNX export](https://huggingface.co/Xenova/all-MiniLM-L6-v2)

```mermaid
sequenceDiagram
 participant M as MongoDB
 participant E as Express
 participant I as Discovery index
 E->>M: Read approved and sold catalogue records
 E->>I: Replace public snapshot
 I->>I: Hash text and model revision, embed changed rows, commit changes and deletions
 E->>I: Query with explicit filters
 I-->>E: Ranked candidate IDs
 E->>M: Recheck approval, allocation, price, condition and category
 E-->>E: Sort and paginate eligible results
```

Express synchronizes at startup and every minute. Each snapshot carries ID, title, description, category, condition, INR price and a derived availability flag. Account records, seller IDs, conversations and payment details stay in MongoDB. Common email and phone patterns are stripped from indexed text. Public sold items can contribute to a purchase profile but cannot be returned as available. New or changed text triggers inference. Price-only and availability updates reuse stored vectors. An atomic SQLite transaction removes absent IDs and applies changes. Failed syncs retry on the next sweep. Changing the index version invalidates incompatible cached vectors.

## Retrieval and recommendations

BM25 uses title tokens twice, description and category once, with k1=1.2 and b=0.75. Semantic search uses normalized cosine similarity with a 0.22 candidate threshold. Reciprocal rank fusion combines the two ranked lists with default constant 60 (`DISCOVERY_RRF_K`). Relevance is the default sort. Price, condition and category are explicit filters. The query box does not infer a budget from prose. Stable IDs break ties. Public search ranks up to 1,000 candidates and paginates 12 at a time. The offline evaluation uses the same smaller top-100 candidate window for every retrieval method.

Express derives a personal profile from the signed-in account's last 90 days, bounded to 500 recent events and 100 weighted items. Views weigh 1, wishes and accepted offers 4, submitted offers 5 and completed purchases 8. A 30-day half-life discounts older events. Only the strongest decayed signal per item counts. Unwishing removes the corresponding wishlist signal. Phase 2 search events carry no query or product, so they do not influence individual preferences. Python receives weights and listing IDs without account identifiers.

The personalized score combines cosine similarity to a weighted embedding centroid (80%), weighted category preference (15%) and proximity to the user's weighted mean price (5%). Set `DISCOVERY_PREFERENCE_WEIGHTS` to three nonnegative fractions to change the mix. After ranking, more than two exact duplicate titles are deferred. Similar listings use the current product as the anchor and require the same category. Trending uses the count of distinct users interacting with an item in 30 days. Cold users see popularity, then fresh eligible listings to fill empty slots. Recently viewed items preserve recency. MongoDB excludes the user's own listings and completed purchases on recommendation surfaces. Explanations indicate the source of each card. Sparse synthetic interactions do not justify training collaborative filtering.

## Contracts and failure behavior

| Public GET route under /api/discovery | Inputs and response |
| --- | --- |
| search | q (up to 100 characters), mode (semantic, lexical, hybrid), category ID, condition, min/max INR, sort (relevance, low, high, newest), page. Returns source, total and items. |
| suggest | q. Returns public listing titles and matching category IDs/names. A one-edit word comparison over up to 500 eligible titles provides typo recovery when substring suggestions are empty. |
| recommend | surface (personal, similar, trending, category, recent), product ID for similar, category ID for category. Returns items with reasons. Recent requires login. Personal uses the current session or cold start. User IDs are rejected as request inputs. |

FastAPI exposes authenticated GET /health and POST /sync, /search, /recommend. Health includes model/index version, readiness and row count. Express validates returned IDs and hydrates customer-visible fields from current MongoDB data. A missing service, failed inference, invalid result or request timeout falls back to public title/description substring search or popularity/freshness. The default interactive timeout is 1,800 ms. The frontend only contacts Express. The Discover page debounces queries and suggestions, provides filters and empty-result recovery, and links to existing listing pages. Product detail pages show similar listings.

## Reproduce on Windows

From the repository root with Python 3.11 and Node 24:

```powershell
py -3.11 -m venv .venv-discovery
.\.venv-discovery\Scripts\python -m pip install -r ai/requirements.txt
.\.venv-discovery\Scripts\python ai/acquire.py
$env:DISCOVERY_TOKEN = node -p "require('node:crypto').randomBytes(32).toString('hex')"
$env:DISCOVERY_URL = 'http://127.0.0.1:8093'
.\.venv-discovery\Scripts\python -m uvicorn service:app --app-dir ai --host 127.0.0.1 --port 8093
```

Give Express the same private token and URL in its environment or private backend .env. Start MongoDB, Express and Vite as described in [local development](LOCAL_DEVELOPMENT.md). Open /discover in the frontend. With the AI process running, `node backend/scripts/sync-discovery.js` reconciles the index immediately against the configured loopback database. For an independent rebuild, start the service with `DISCOVERY_DB` set to a new SQLite filename, then run the sync command. Model acquisition verifies the tokenizer and ONNX checksums. The venv, weights, index and generated fixture stay out of Git.

To create an optional synthetic development catalogue, first start a **dedicated** local replica set using the runbook. Choose a fresh database suffix. The seeder checks for a loopback URI and refuses a populated database.

```powershell
.\.venv-discovery\Scripts\python ai/dataset.py | Set-Content -Encoding utf8 ai/.local/synthetic.json
node backend/scripts/seed-discovery.js ai/.local/synthetic.json 'mongodb://127.0.0.1:27018/campusmart_synthetic_run1?replicaSet=campusmart'
```

Point the development backend at that URI to browse. The fictional accounts are activity fixtures, without published credentials. Evaluation and automated tests require no persistent demo database.

## Evaluation

```powershell
.\.venv-discovery\Scripts\python ai/evaluate.py
.\.venv-discovery\Scripts\ruff check ai
.\.venv-discovery\Scripts\python -m unittest discover -s ai -v
$env:CAMPUSMART_AI_TEST='1'
$env:CAMPUSMART_BROWSER_SMOKE='1'
npm.cmd --prefix backend test
```

Seed 731 creates 25 variants for each of 20 product families across ten categories. Of 500 listings, 440 are eligible. The 83 fixed queries include exact titles, synonyms, model names, paraphrases, missing letters, explicit category/price constraints, an ambiguous query and two queries with no judged matches. Binary synthetic judgments use the intended product family and filter constraints. Empty judgments contribute zero to ranking metrics. All modes use identical candidates and judgments. None of the synthetic data trains the model. These manually constructed families and queries form a development benchmark. Selecting a default from them requires independent validation before making general quality claims.

| Retrieval | Precision@5 | Recall@5 | Recall@10 | NDCG@10 | MRR@10 | Warm mean ms/query |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| BM25 | .7663 | .1817 | .3617 | .7625 | .7631 | .82 |
| Semantic | .9253 | .2314 | .4561 | .9192 | .9347 | 1.30 |
| Hybrid RRF | .8988 | .2245 | .4495 | .9012 | .9145 | 2.21 |

Semantic is the initial UI default on the strength of this benchmark. Each relevant family can contain more than ten eligible variants, which limits achievable Recall@10. Measurements on Windows x64, Intel Family 6 Model 186, include 0.070 s model loading and 0.603 s initial indexing. SQLite occupied 937,984 bytes. Warm latency measures the in-process retrieval function, excluding HTTP, MongoDB and browser rendering. [Machine-readable run](../ai/evaluation.json)

Seed 912 generates 100 fictional shoppers with stable product-family interests, 80% in-family sampling and 20% exploration. Globally split days 0–8 for history and days 9–11 for held-out interactions. Popularity also uses only the earlier days. Fifteen shoppers have no training activity. Previously seen products are excluded. Metrics average over shoppers with at least one unseen held-out item. Content uses the latest item, personalization uses all weighted history. Coverage is the share of eligible catalogue IDs appearing in top tens.

| Recommendation | Precision@10 | Recall@10 | NDCG@10 | Hit rate@10 | Coverage | Cold hit rate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Popularity | .0081 | .0320 | .0186 | .0707 | .0318 | .0667 |
| Latest-item content | .0545 | .2407 | .1688 | .4343 | .7727 | .0667 |
| Personalized | .0818 | .3418 | .2331 | .5556 | .7750 | .0667 |

Family-based activity favors content methods by construction. Cold-start results are identical because every method uses the same fallback. Before a broader rollout, collect consented relevance judgments, test less predictable interests and multilingual queries, and benchmark concurrent requests and large snapshots. The single-process index and full catalogue reconciliation target small local catalogues. No real-world engagement or conversion lift was measured.
