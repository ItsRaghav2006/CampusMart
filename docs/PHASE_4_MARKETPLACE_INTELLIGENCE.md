# Marketplace intelligence pilot

## Using the features

A verified student can open **Shopping tools** in the navigation, ask for products, compare selected results, or total the selected asking prices. From a product detail page, **Ask about this listing or find alternatives** carries its ID to the assistant. **List a New Product** includes the draft and price tools. Draft fields stay editable, and the seller submits the ordinary listing form to publish for moderation. Shopping tools also contains the seller's analytics or, for a verified administrator, the review queue.

```mermaid
flowchart LR
  UI[React] -->|Verified session| E[Express intelligence routes]
  E -->|Read-only shopping tools| M[(Authoritative MongoDB)]
  E -->|Optional choice from an enum| L[Loopback Ollama]
  E -->|Validated image bytes or text search| AI[Existing FastAPI process]
  AI -->|CPU ONNX| S[(Existing SQLite database)]
  E -->|Admin review records| M
```

## Assistant and provider contracts

`POST /api/intelligence/assistant` accepts a message of up to 400 characters plus optional validated context containing a search phrase, category, condition, maximum price, sort and up to eight selected product IDs. The frontend keeps the conversation in component memory. Refreshing or leaving the page clears it. Each turn validates the context again, including IDs returned on previous turns. No server endpoint exposes conversation history.

The allowlisted actions are search, details, compare, similar, personal and total. They use the Phase 3 discovery functions or current approved and available MongoDB records. Similar can start from a sold listing. Every returned alternative must still be eligible. Comparison shows recorded price and condition. Basket arithmetic uses integer minor units and excludes delivery. Limits such as “under ₹1,000” are per item, with strict upper bounds for “under” and “below”. New and used are the only recorded condition classes. The assistant cannot independently assess “good condition”. Unsupported or ambiguous phrases may need rephrasing. Clear the conversation to drop all filters.

The default mode is a deterministic parser and templates. An optional local Ollama adapter chooses a read-only action for an ambiguous request or suggests a category from the current category names. Configure `LOCAL_LLM_URL` as a loopback HTTP origin and `LOCAL_LLM_MODEL` as an already installed local chat model with structured-output support. The adapter posts to /api/chat, enforces an enum schema, rejects extra output fields, disables redirects and times out after three seconds. Invalid responses fall back to deterministic mode. Use an offline local model. No hosted model, API key or automatic model pull is configured.

The provider receives the current user-entered shopping request or seller-supplied listing text and allowed choices. It receives no session credentials, history, retrieved descriptions, buyer identities, messages or financial records. A provider cannot supply prices, result IDs, HTML, arbitrary URLs or executable tools. The server constructs the response from database results. The local provider protocol was exercised with a controlled HTTP fixture, including invalid choices and service failure. An installed generative model's language quality was not evaluated. [Ollama structured output contract](https://docs.ollama.com/capabilities/structured-outputs)

## Visual retrieval

```mermaid
sequenceDiagram
  participant E as Express
  participant A as FastAPI
  participant D as MongoDB
  E->>D: Read eligible catalogue image references
  E->>A: Reconcile manifest
  A-->>E: Missing or changed image IDs
  E->>A: Normalized bytes from managed upload directory
  A->>A: Compute embedding and upsert versioned SQLite row
  E->>A: Query image with category and price constraints
  A-->>E: Ranked IDs and indexed filenames
  E->>D: Recheck current filename, price, category and availability
```

The optional encoder is quantized DINOv2-small. This image-only encoder fits image-to-image retrieval without a second language encoder. The pinned export is 24,451,943 bytes. Acquisition verifies SHA-256. Preprocessing converts to RGB, rescales the short edge to 256, centre crops to 224, applies the exported ImageNet normalization, and L2-normalizes the CLS vector. ONNX Runtime uses two CPU threads. Normalized vectors use cosine ranking. No PyTorch or CUDA installation is needed. [Pinned model export](https://huggingface.co/Xenova/dinov2-small/tree/c2bb04a51fab207c420665f1946016107bffc701)

Express independently reconciles the image catalogue on startup and every minute. The manifest updates filter metadata, discards changed filenames and removes missing, moderated or unavailable IDs. An unchanged filename and model revision reuse its vector. This relies on the application's upload convention of issuing a new name for each image. Indexing retries missing images on the next sweep. The SQLite vision table is disposable. A new database file plus reconciliation rebuilds it.

Query multipart uploads use the existing one-file, 3 MiB limit and image validator, including decoded dimensions, signature checks, animation rejection and canonical re-encoding. Express reads indexed files only from the configured managed directory. Queries accept uploaded bytes and never fetch user URLs. No query image is saved. Missing model weights or unavailable inference leave shopping, textual discovery and checkout usable. Cards can be absent for up to one synchronization interval after a listing receives an image.

## Seller assistance, price and analytics

| Route under /api/intelligence | Contract |
| --- | --- |
| POST /draft | Verified student supplies title, description, optional category and condition. Returns an editable title, description, possible category, extracted terms, inspection checklist and missing fields. The four-field completeness score measures presence. It does not certify facts or quality. |
| POST /price | Title and category required, condition and target listing ID optional. Returns current comparable listing references, sample size, evidence label and quartiles. |
| POST /visual | Single multipart image field named image, optional category ID and maximum INR price. Returns current eligible listings in visual rank order. |
| GET /analytics | Verified seller's own figures, with a rolling days parameter from 1 to 90. No seller ID argument is accepted. |
| POST /trust/scan | Verified admin inspects up to 25 listings. Pass the returned cursor to continue. |
| GET /trust | Admin queue paginated by status and page. |
| POST /trust/resolve | Admin supplies a signal key and resolution notes. Records the reviewer and changes an open review to resolved. |

Price intelligence requests current same-category discovery results, optionally matches condition, excludes the supplied target ID and requires title token overlap. Up to twelve search results enter the comparable filter. At least three comparable asking prices are required for an estimate. The range spans the 25th to 75th percentiles with a median and links to evidence. No private order or completed-sale price enters the estimate.

Analytics aggregate activity by listing and UTC day. Active listing count is current. Views, wishes and removals count events within the range. Offers count submitted offer records. Confirmations, handovers and cancellations use timestamped order history, including orders created before the selected period. Completed value sums recorded order totals in minor INR units, including any delivery fee. These are transaction values, without proof of seller settlement. Missing legacy history is excluded. Engagement on removed listings cannot always be attributed. The 90-day activity retention bounds historical coverage. A zero-view denominator yields null. Individual shopper identities and browsing histories are excluded.

## Trust review

Per listing, the scanner considers up to 200 recent same-category peers. Signals include substantially overlapping description vocabulary, asking prices outside a configurable multiple of the comparable median, and, when visual inference is available, highly similar listing images. Defaults are 0.85 text overlap, a factor of 3 for price and 0.99 image cosine similarity. Repeated identical evidence upserts the same review key. Evidence, references, priority, timestamps, status and resolution notes are admin-only. Review resolution has no listing, account or order enforcement side effect. Missing images can skip image checks. Sparse categories can have insufficient price evidence.

## Setup and verification

Start with the [Phase 3 local setup](PHASE_3_AI_DISCOVERY.md). In the project root:

```powershell
.\.venv-discovery\Scripts\python -m pip install -r ai/requirements.txt
.\.venv-discovery\Scripts\python ai/acquire_vision.py
```

Set `VISUAL_SEARCH=true` in the backend's private environment. Use the same `DISCOVERY_URL` and `DISCOVERY_TOKEN` already configured for text discovery. Start the FastAPI and Express processes and Vite. Supply an actual approved listing image for an interactive retrieval demonstration. The Phase 3 synthetic text seeder supplies no photos. The optional LLM and admin thresholds are documented in backend/.env.example.

```powershell
$env:CAMPUSMART_AI_TEST='1'
$env:CAMPUSMART_VISION_TEST='1'
$env:CAMPUSMART_BROWSER_SMOKE='1'
npm.cmd --prefix backend test
.\.venv-discovery\Scripts\python -m unittest discover -s ai -v
.\.venv-discovery\Scripts\ruff check ai
.\.venv-discovery\Scripts\python ai/evaluate.py
.\.venv-discovery\Scripts\python ai/evaluate_visual.py
.\.venv-discovery\Scripts\python ai/dataset.py | node backend/scripts/evaluate-market.js
```

## Measured results and limitations

- **Visual retrieval.** The benchmark generates original geometric product illustrations locally using Pillow primitives. It incorporates no third-party photos, fonts or image assets. Eight shape families have six indexed and three separately rendered query variants each. Seeds vary colour, translation, rotation and background across renderings. Relevant items share the family. The real encoder achieved Precision@5 **1.000**, Recall@5 **0.8333** and Recall@10 **1.000**. With six relevant references, 5/6 is the highest possible Recall@5. On the local CPU the run measured 0.152 s model loading, 2.960 s indexing, 52.55 ms mean warm query time and 110,592 bytes for the image-only SQLite benchmark. These measurements exclude HTTP and browser rendering. The queries share shape templates with the index. Real photographs, clutter, occlusion and physical changes in viewpoint remain unbenchmarked. [Visual run](../ai/visual_evaluation.json)
- **Price estimate.** From 440 available synthetic listings, hold out the final variants in every family before computing estimates. The reference pool contains 360 listings. Matching category, condition and title overlap gave estimates for all 80 held-out variants, with median-estimator MAE **₹134.36**. This measures the estimator against synthetic asking prices using an offline reference pool. Online retrieval quality and real resale values can differ. [Price and trust run](../ai/market_evaluation.json)
- **Trust rules.** Six labelled description pairs gave 2 true positives, 3 true negatives, 0 false positives and 1 false negative. Six labelled price scenarios gave 2 true positives, 2 true negatives, 1 false positive and 1 false negative. A legitimately discounted product can trigger review. A paraphrased duplicate can escape lexical overlap. The image threshold has no labelled real-abuse calibration. These scenarios do not measure fraud prevalence or real-world accuracy.
- **Shopping grounding.** HTTP tests exercise exact budget boundaries, unchanged product IDs and prices, a multi-turn comparison and subtotal, an instruction-like product description, unavailable selection removal, invalid tool arguments, blocked writes and provider fallback. Additional checks cover private seller analytics, trust role authorization, image validation and rejection of stale visual results. The isolated Edge flow visits Shopping tools and verifies the empty result for a newly allocated listing.
- **Phase 3 preservation.** On the same 83 queries, semantic NDCG@10 remained **0.9192**, hybrid **0.9012** and BM25 **0.7625**. Personalized recommendation hit rate@10 remained **0.5556**.
