# Commerce, payments and physical handover

```mermaid
flowchart LR
  UI[React marketplace] -->|Bearer REST| API[Express commerce and marketplace]
  UI <-->|Authenticated Socket.IO| RT[Private user rooms]
  API -->|Majority transactions| DB[(MongoDB replica set)]
  DB -->|Notice inserts| RT
  API -->|Test order and payment lookup| RP[Razorpay sandbox]
  RP -->|Signed raw webhook| API
  Sweep[Expiry, deadlines and reminders] --> DB
```

## Inventory and order transitions

| Domain | Stored transitions and conditions |
| --- | --- |
| Listing | An approved, available listing goes through reserved, allocated and sold. Release requires a match on the owning order ID. Moderation, edit and delete cannot displace an allocation. |
| Reservation | Held until checkout expiry (15 minutes by default), allocated on confirmation, fulfilled on handover, or released on eligible cancellation or expiry. The original hold clock no longer applies after confirmation. |
| Order | Placed → Confirmed → Completed. Expired and Cancelled are terminal for that reservation. Historical orders retain their original IDs and states. |
| Payment | Cash or UPI starts Pending. BuyerReported and SellerConfirmed identify who has attested. Mutual requires both. An open payment dispute is represented alongside the original payment state. Online checkout stays Pending or Failed until trusted capture. Exceptions enter RefundRequired and a matching processed full refund changes the state to Refunded. |
| Fulfillment | Unscheduled → proposed → scheduled → ready → handed_over. Either participant can propose a replacement, the other accepts or rejects. A missed scheduled or ready meeting permits rescheduling or dispute. Only active public locations and future times up to the order deadline qualify. |
| Dispute | A participant can open a condition, payment, handover, missed pickup or unavailable-item case. Open cases block ordinary fulfillment. Administrators resolve with notes. History records the actor and time. Financial evidence and inventory guards still apply. |

```mermaid
sequenceDiagram
  participant B as Buyer
  participant A as API
  participant D as MongoDB
  participant P as Sandbox
  B->>A: Reserve listing with request key and optional offer
  A->>D: Expire stale hold, then transactionally claim listing and create order
  D-->>B: Committed hold, server price and deadline via API
  B->>A: Begin sandbox checkout
  A->>P: Create INR order with server total
  B->>A: Submit signed checkout response
  P->>A: Signed capture with event ID
  A->>D: Record event and allocate or flag refund review
```

The transaction reads a snapshot and commits with majority write concern. A conditional write against the same Product serializes competitors. The winning transaction redeems any accepted offer, writes an immutable INR total and delivery fee in minor units, and inserts the order, history and notifications. A failed write rolls back all of them. A UUID request key is scoped to product and buyer. Repeating it with the same checkout returns the recorded order, including after expiry. Changing its terms conflicts. A legacy caller without a key can retrieve its active hold. A fresh key cannot displace another buyer. Reservation and order reads and the sweep reclaim due holds from persisted timestamps. An expired offer cannot be redeemed even when its historical stored status is accepted.

The backend verifies checkout HMAC against the stored provider order. Webhooks use a separate secret over the untouched bytes. A signed capture or authenticated provider lookup must match the stored association, amount, INR currency and an unexpired hold before allocating. The payment ledger deduplicates delivery IDs. Payment IDs protect against repeat captures under different delivery IDs. A late capture records a financial exception without reassigning the listing. Extra captures and partial refunds require admin review. A request racing provider order creation can produce an unused remote order. The client receives only the association persisted on its order. This test integration offers no marketplace custody, real seller payout or refund guarantee.

```mermaid
sequenceDiagram
  participant B as Buyer
  participant A as CampusMart
  participant S as Seller
  B->>A: Propose public location and local time
  S->>A: Accept schedule and mark ready
  B->>B: Inspect item
  B->>A: Confirm offline payment if applicable
  S->>A: Confirm offline receipt if applicable
  B->>A: Request short-lived code
  B-->>S: Share code after accepting handover
  S->>A: Verify code
  A->>A: Consume code, mark sold, complete order and record purchase atomically
```

Online handover requires captured payment. Offline handover requires mutual attestation. A random six-digit code is bound to the order with HMAC, expires after five minutes, locks after five wrong attempts, and can be regenerated after 30 seconds. A replacement schedule, dispute or release invalidates the code. Only the issuing buyer gets plaintext. This records buyer-authorized acceptance. The platform cannot independently verify cash, direct UPI, physical presence or item condition.

Unpaid cancellation releases inventory. Captured-order cancellation opens refund review and holds inventory. A payment disagreement or existing offline attestation requires participant or admin follow-up. Passing a fulfillment deadline raises a review for an allocated order without an existing dispute. The sweep also creates one reminder per user, order and scheduled time in the hour before pickup. Times are stored as UTC instants and rendered in the browser's local timezone.

## API and socket contracts

Processed refunds are counted once per provider refund ID in the captured currency. A partial refund holds the payment in review until processed refunds total the capture. Resolving an overdue allocated order grants a new fulfillment window. The deadline sweep can open a subsequent overdue review.

All paths below are relative to `/api`. Protected HTTP calls use the Phase 1 Bearer session. State-changing endpoints reject unknown input fields. Private marketplace actions require verified campus membership.

| Resource | Operations |
| --- | --- |
| Reservation | `POST /orders/:productId` accepts optional UUID requestKey, pickup or delivery, and accepted offer ID. Buyer and seller histories are `GET /orders/my-orders` and `/orders/seller-orders`. |
| Order actions | `POST /orders/:action/:orderId` supports confirm (cash or upi method), propose (location ID and ISO time), accept, reject, missed, ready, offline, issue, handover (code), dispute (reason and description), resolve (admin notes). Cancel via `PUT /orders/cancel/:orderId`. |
| Payments | Buyer POSTs to `/orders/sandbox/:orderId` and `/orders/signature/:orderId`. Provider POSTs raw signed events to `/payments/webhook`. Admin GETs `/orders/payment-review` or POSTs `/orders/reconcile/:orderId` to check current provider payment attempts. |
| Locations | GET `/orders/locations` for active places. Admin GET `/orders/locations/admin/all`, POST `/orders/locations/new`, PUT `/orders/locations/:id`. Store campus, public name, description, hours and active flag. |
| Chat | GET `/market/threads`, POST `/market/threads/:productId`, GET or POST `/market/threads/:id/messages`. POST takes text up to 1,500 characters and is limited to 30 messages/minute per sender. Reading marks the returned recipient messages read. |
| Offers | GET or POST `/market/threads/:id/offers` in positive integer minor units. POST `/market/offers/:id` with accept, reject, cancel or counter and counter amount. Only the current proposer can withdraw. Only the counterparty responds. The original offer expires after 24 hours. |
| Wishlist and notices | GET `/market/wishlist`, PUT or DELETE `/market/wishlist/:productId`. Removed/unavailable products remain removable. GET `/orders/notifications` returns items and unread count. PUT `/orders/notifications/:id` or `/orders/notifications/read-all` updates the owner's records. |
| Reputation | POST `/market/reviews/:orderId` with rating 1–5 and optional text. GET `/market/reputation/:userId` for visible reviews and average. POST `/market/reviews/:id/report`. Admins GET `/market/reported` and PUT `/market/reviews/:id/moderate` with hidden flag. |

Threads, wishes, offers and notices use a descending ObjectId cursor (`before`, 30 per page). Messages return the latest 40 in reading order. Reviews return 20. Socket.IO uses the HTTP server origin and handshake `auth.token`. The server assigns the authenticated user's room, disconnects expired sessions and rechecks session validity before delivery. Clients receive `notice` with ID and event, and `message` with the persisted message for its recipient. Reconnect and periodic HTTP reads recover durable state. Multiple app instances would need a shared adapter such as Redis, coordinated sweep ownership and shared rate limits.

## Storage, privacy and compatibility

The database enforces unique keys for a reservation request, sender-direction review, user/listing wish, buyer/listing thread and user/notice key. Provider delivery IDs and order-bound codes use document primary keys. Order expiry and product lookups, per-thread message pagination and user activity use secondary indexes. New fields are additive. Active legacy orders block new checkout on their listing. Old fulfilled or paid records require human review before changing financial or fulfillment status. Run the read-only preflight against a backed-up development copy before applying indexes. Application startup checks required uniqueness on populated databases. [Local migration procedure](LOCAL_DEVELOPMENT.md)

Activity records contain server-derived user, optional product, kind and timestamps. Kinds are view, search, wish, unwish, offer, accept and purchase. MongoDB expires them after 90 days on its TTL schedule. Raw search phrases, bank details and message text are excluded from activity. No client activity-write or private-history endpoint is exposed. A future discovery baseline can use category affinity and completed purchases after governance and evaluation. Reviews publish immediately after an eligible completed transaction to keep the first moderation workflow simple. The public aggregate excludes hidden reviews.
