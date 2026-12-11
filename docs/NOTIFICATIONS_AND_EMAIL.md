# Notifications and email

MongoDB Notice documents carry an optional private email job. Their unique user/key constraint deduplicates business events. The existing session commits the recipient's notice and its job with the order, offer, review or listing change. Inserting a notice publishes a change stream event to authenticated sockets in that user's room. Clients refresh from durable storage on connect, on new events and periodically. Read operations, unread counts, cursors, individual and bulk read mutations and preference mutations are scoped to the authenticated user.

| Trigger | In-app recipients | Email recipients |
| --- | --- | --- |
| Registration verification or password reset | Account page | Account owner via expiring personal link |
| Buyer reserves a listing | Buyer and seller | Buyer confirmation and seller new-order mail |
| Order confirmation, verified capture or mutually recorded offline payment | Buyer and seller | Both |
| First unilateral offline report | Buyer and seller | None until both agree |
| Proposal, reschedule, acceptance or rejection of meeting | Buyer and seller | Both |
| Ready for pickup or local delivery, missed meeting or pickup reminder | Buyer and seller | None |
| Expiry, cancellation, handover and completion | Buyer and seller | Both |
| Dispute opened, deadline escalation or resolved | Buyer and seller | Both |
| Refund required | Buyer and seller | Both |
| New message | Other thread member | None |
| Offer, counteroffer, acceptance or rejection | Other participant | Other participant when offer emails are enabled |
| Offer cancellation | Other participant | None |
| New review after handover | Reviewed participant | None |
| Listing approved or rejected | Listing owner | Listing owner |
| Approved wishlist listing becomes available or its approved price falls | Watchers with wishlist notices enabled | None |

Verified administrators receive an in-app review notice for a new dispute or deadline escalation. Its link opens the administrator dispute queue. Order history also records code issuance and unsuccessful code submissions without disclosing a code. Delivery shares the existing handover progression. The buyer and seller receive one completion event at successful handover.

The header bell and commerce list show unread state, timestamps and destination links. Under Notifications, users can disable offer email and wishlist notices. Account security and essential transaction emails remain enabled when a sender is configured. Older records retain their original event data and use generic destination links where necessary.

One worker drains up to 20 jobs sequentially per tick. An atomic claim sets a two-minute lease and increments attempts. The completion update requires the claim token. Temporary failures back off from 30 seconds up to one hour. A permanent SMTP 5xx or the retry limit marks the job failed. Check pending age and failed statuses privately. After correcting a transport error an operator may requeue a specifically reviewed failed job by setting email.status to retry, email.attempts to zero and email.due to the current time. A crash after SMTP acceptance can cause a duplicate. Retries reuse Message-ID. Sent means transport acceptance or successful local capture. Inbox delivery requires recipient confirmation. Identity links follow the existing synchronous issuance and invalidation path so tokens are excluded from the durable marketplace job schema.

## Configure a sender

### Preview without SMTP

The December handoff includes `.phase6-scans/email-preview.html` and `.phase6-scans/email-preview.txt`. Open those files directly to inspect a synthetic reservation confirmation. To regenerate them from the real template, run the following from the repository root. The command only renders files locally.

```powershell
New-Item -ItemType Directory -Force .phase6-scans | Out-Null
node -e "const fs=require('fs'),m=require('./backend/templates/emailTemplates').template('Your reservation is confirmed','http://localhost:5196/commerce','Sample order for a campus library pickup.');fs.writeFileSync('.phase6-scans/email-preview.html',m.html);fs.writeFileSync('.phase6-scans/email-preview.txt',m.text)"
```

The populated demo's worker uses MAIL_MODE=local. After creating an order on the copy, find the captured JSON in the demo runtime folder's `mail` directory. It contains the recipient, subject, HTML and text. Treat captured account links as private. A disabled-mail deployment holds its marketplace jobs until an operator reviews and enables delivery.

### Authorized SMTP setup

Use MAIL_MODE=local for private development capture, disabled for infrastructure checks or restore drills, and smtp for authorized sending. Development SMTP accepts only MAIL_TEST_RECIPIENT. Automated tests reject SMTP configuration. SMTP_PORT=465 uses implicit TLS and port 587 requires STARTTLS. Set MAIL_FROM, SMTP_HOST and paired SMTP_USER / SMTP_PASSWORD in the ignored environment file. Keep sender credentials out of chat, version control and terminal output.

For Gmail, use a dedicated sender with two-step verification. Generate an app password in that account if the organization's policy supports it. Set SMTP_HOST=smtp.gmail.com, SMTP_PORT=465 or 587, SMTP_USER and MAIL_FROM to the authorized address and SMTP_PASSWORD to the app password. Restrict the recipient before testing. Workspace policies, provider quotas or Advanced Protection may prevent this setup. Rotate or revoke the app password if needed. [Google app-password guidance](https://support.google.com/accounts/answer/185833)

For a production domain, authorize the provider in SPF, configure DKIM signing, publish DMARC and verify From-domain alignment. Review provider quotas, bounces and spam complaints before any pilot. [Google sender requirements](https://support.google.com/a/answer/81126)

After separate authorization, run `node --env-file=backend/.env backend/scripts/smtp-smoke.js --send-authorized-test` from the project root using a dedicated development config. Check SMTP acceptance and have the named recipient confirm both message content and inbox arrival. This command is independent of the marketplace worker and cannot drain existing jobs.

Email verification applies to personal and institutional addresses. Inbox ownership and optional self-reported campus affiliation are distinct. [Phase 6.2 evidence](PHASE_6_2_PRODUCT_REFINEMENT.md)
