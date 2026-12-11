# Release architecture

See the [architecture history](ARCHITECTURE.md) for original decisions and the [deployment guide](DEPLOYMENT.md) for runtime configuration. These diagrams describe the checked-in application.

## System topology
```mermaid
flowchart LR
  UI["React/Vite · REST and Socket.IO"] --> API["Express modular monolith"]
  API --> DB[("MongoDB replica set")]
  API --> Images[("Managed WebP uploads")]
  API --> AI["Optional FastAPI on CPU"]
  AI --> SQLite[("Derived SQLite index")]
  API --> Mail["Local capture or SMTP"]
  Provider["Razorpay sandbox"] <-->|Signed events and reconciliation| API
```

## Authentication and authorization
```mermaid
flowchart LR
  Signup["Validated signup"] --> Account["Normalized unique account · bcrypt"]
  Signup --> Verify["Hashed expiring single-use link"]
  Verify --> Inbox["Inbox confirmation"]
  Login["Password verification"] --> JWT["Signed session · session version"]
  JWT --> Gate["Resolve current user and role"]
  Gate --> Scope["Required verification and ownership"]
  Inbox --> Scope
  Reset["Password reset or change"] --> Invalidate["Increment session version"]
```

## Hybrid search
```mermaid
flowchart LR
  Catalogue["Express catalogue snapshot"] --> Index["SQLite term and vector index"]
  Browser["Query and filters"] --> API["Discovery API"]
  API --> BM25["BM25"]
  API --> MiniLM["MiniLM embedding and cosine"]
  Index --> BM25
  Index --> MiniLM
  BM25 --> RRF["Reciprocal rank fusion"]
  MiniLM --> RRF
  RRF --> Live["Live MongoDB eligibility and sort"]
  API -->|AI unavailable| Fallback["Catalogue text fallback"]
  Live --> Page["Paginated listing cards"]
  Fallback --> Page
```

## Recommendations
```mermaid
flowchart LR
  Actions["Views · wishlist · offers · purchases"] --> Mongo["Activity and listing records"]
  Mongo --> Preferences["Recent category and signal weights"]
  Mongo --> Popularity["Aggregate popularity"]
  Preferences --> Rank["FastAPI personalized ranking"]
  Popularity --> Rank
  Rank --> Live["Express filters current eligible inventory"]
  Popularity -->|Cold start or outage| Live
  Live --> UI["Recommendations"]
```

## Visual search
```mermaid
flowchart LR
  Upload["Listing upload"] --> Decode["Validate, decode and normalize"]
  Decode --> Files["Managed images"]
  Files --> Encoder["DINOv2-small · ONNX CPU"]
  Encoder --> SQLite["Image embedding index"]
  Query["Uploaded query image"] --> DecodeQuery["Validate and normalize in memory"]
  DecodeQuery --> EncoderQuery["DINOv2 query embedding"]
  SQLite --> Similar["Cosine similarity"]
  EncoderQuery --> Similar
  Similar --> Gate["Similarity threshold · price and category"]
  Gate --> Live["Mongo eligibility and exact image identity"]
```

## Order, payment and handover
```mermaid
flowchart LR
  Order["Authenticated purchase or accepted offer"] --> Reserve["Transactional hold"]
  Reserve -->|Timeout or cancellation| Release["Release inventory"]
  Reserve --> Online["Sandbox provider checkout"]
  Online --> Verify["Signed capture, amount and event dedupe"]
  Reserve --> Offline["Select cash or direct UPI"]
  Offline --> Confirmed["Confirmed order"]
  Verify --> Confirmed
  Verify -->|Late or inconsistent capture| Review["Reconciliation or refund review"]
  Confirmed --> Plan["Agree pickup or seller delivery"]
  Plan --> Ready["Ready for handover"]
  Ready -->|Cash or UPI| Mutual["Both parties confirm"]
  Mutual --> Code["Buyer obtains expiring code"]
  Ready -->|Verified sandbox payment| Code
  Code --> Complete["Seller verifies code · transaction completes"]
```

## Messaging and notifications
```mermaid
flowchart LR
  Actor["Buyer or seller"] --> Scope["Check membership and action"]
  Scope --> Tx["MongoDB transaction"]
  Tx --> Msg["Message or offer"]
  Tx --> Notice["Recipient-scoped notice"]
  Notice --> Stream["Change stream"]
  Stream --> Socket["Authenticated recipient room"]
  Socket --> Refresh["Client refreshes history and unread state"]
  Msg --> History["Authorized REST history"]
  History --> Refresh
```

## Email outbox
```mermaid
flowchart LR
  Business["Eligible commerce transaction"] --> Notice["Notice with embedded delivery job"]
  Notice --> Lease["Worker claims due job with lease"]
  Lease --> Render["Render HTML and plain text"]
  Render --> Local["Local capture"]
  Render --> SMTP["Configured SMTP"]
  SMTP --> Final["Succeed or retry with bounded backoff"]
  Local --> Final
  Lease -->|Worker exits| Recover["Lease expires and job is reclaimed"]
  Recover --> Lease
```

## Deployment
```mermaid
flowchart LR
  Client["Local browser or configured HTTPS reverse proxy"] --> Edge["Loopback Nginx · React assets"]
  Edge --> API["Private Express container"]
  API --> Mongo["Authenticated Mongo replica set"]
  API --> AI["Private CPU inference"]
  API --> Uploads["Upload volume"]
  Mongo --> DB["Database volume"]
  AI --> AIData["SQLite volume and read-only models"]
  Prom["Optional Prometheus"] --> API
  Graf["Optional Grafana · loopback"] --> Prom
```

MongoDB is authoritative because payment, inventory, messaging and notifications need shared transaction boundaries. The index can be rebuilt, and catalogue reads still work when AI is unavailable. A single Mongo member enables transactions without providing failover. Job leases allow worker recovery, while a transport interruption during SMTP acceptance can produce a repeated message. Scaling beyond one host would require shared media, coordinated scheduling and Socket.IO event routing. No external vector service or paid model is required for the default experience.
