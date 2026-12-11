# CampusMart demonstration

Use http://localhost:5197/login on the prepared workstation. The buyer, seller and admin accounts belong to the isolated review database. Obtain the private demo credentials from the owner. The environment uses mock payments and captured email. A release checkout can recreate the demo with its own synthetic data.

## Recreate the walkthrough

1. Follow [local setup](LOCAL_DEVELOPMENT.md) with a new loopback replica-set data directory, a fresh `campusmart_*` database and private environment files. Enable local mail capture. Install the two pinned models and start the AI service.
2. Register buyer, seller and admin candidates with addresses under a reserved example domain and fresh passwords. Verify each account using the private local captures. Use the documented local database operator procedure to establish the first admin only in the empty demo database.
3. Create categories and a public pickup location. Publish sample listings with synthetic descriptions and the owner's photos or photos with documented reuse permission. Approve listings in the admin workspace. The guarded [text fixture seeder](PHASE_3_AI_DISCOVERY.md) can populate a separate fresh evaluation database.
4. Open buyer, seller and admin browser contexts. Create a sample conversation and offer, a separate listing for checkout, and a completed pickup for analytics. Confirm both sides of offline payment and complete handover with a one-time code. Browser regression fixtures also exercise signed mock provider capture. Follow the [sandbox setup](DEPLOYMENT.md) for an explicitly authorized test-provider demonstration.
5. Keep captured messages, tokens, secrets, upload directories and model files private. No public callbacks are needed for the recorded local walkthrough.

## Record a 2–3 minute demo

| Time | Action and point |
| --- | --- |
| 0:00–0:25 | Open Discovery. Search for an available item, compare semantic and hybrid results, then apply a price or category filter. |
| 0:25–0:55 | Ask the assistant to find used listings and compare two actual results. Upload a listing photograph in Visual search and show the matching item. |
| 0:55–1:20 | Switch to the seller. Create a listing with a photo and pickup information. Switch to admin to review and approve it. |
| 1:20–1:50 | Open the buyer's conversation, submit an offer and accept or counter it in the seller context. Show unread notification delivery. |
| 1:50–2:20 | Demonstrate reservation and sandbox or offline confirmation. Propose a public pickup time, accept it and demonstrate code-backed handover on synthetic records. |
| 2:20–2:45 | Show seller analytics and the admin overview. Explain that the data is synthetic and the reference deployment is private. |

## Configure controlled external tests

Use the [email guide](NOTIFICATIONS_AND_EMAIL.md) to configure a dedicated Gmail sender with two-step verification and an app password where permitted, or another supported TLS SMTP provider. Use a single authorized test recipient and an ignored private environment file. Gmail or third-party inbox delivery was outside local verification.

For Razorpay, use the three test-only settings in [backend/.env.example](../backend/.env.example) and the documented signed webhook route. Ask the owner before making a sandbox endpoint reachable. The release suite verified signed events and reconciliation through a local fixture. Live credentials and real payments are outside this release.
