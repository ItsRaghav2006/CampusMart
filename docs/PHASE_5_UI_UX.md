# Phase 5 UI and UX

The approved PNG at `docs/design/phase5-reference.png` guided the tilted acid-yellow wordmark, cream canvas, blue actions, black display type, sticker-edged campus portrait, outlined category tiles, and compact product cards. Layered charcoal surfaces differentiate the dark theme. The campus sticker reads “Campus finds” so buyers can still use a seller's local delivery option. Categories, listings, prices, condition, and recommendation reasons come from the API.

## Design system

| Role | Implementation |
| --- | --- |
| Brand | Electric blue `#2424F5`, acid yellow `#EEFF00`, lavender `#DCC7FF`, cream `#F8F4EB`, ink `#111111`, white `#FFFFFF` |
| Typography | Locally hosted Bricolage Grotesque for display and DM Sans for body and controls. Font fallbacks are system fonts. Each font ships with its SIL Open Font License in frontend/public/fonts. |
| Layout | Fluid margins and headline sizes, two-to-six-column product grids, horizontally scrollable category tiles, and a mobile menu and native filter dialog |
| Interaction | Visible focus, minimum-height controls, modest offset-shadow press feedback, lazy product photos, and reduced-motion overrides |
| State | Real loading, empty and error messages, statuses with text, notification read state, session-scoped navigation and data |
| Theme | Light, dark, and system settings persist locally. The initial HTML applies the stored mode before React renders. |

The shared Marketplace components implement search, suggestions, links to visual search, category navigation, product cards, wishlist controls, wordmark, status messages, image previews, and footer. Semantic tokens and shared styles live in `frontend/src/market.css`. The new hero is an original generated campus collage stored as a local transparent WebP. Angular backing shapes, grid tape, sticker and text are CSS and HTML.

## Route coverage

- **Home and discovery.** Editorial hero, live categories, fresh listings, conditional recommendations, debounced search, semantic/keyword/hybrid modes, active filters, pagination, and mobile filters.
- **Listing detail.** Image enlargement, asking price, condition, status, pickup and delivery, server-backed checkout, wishlists, direct links to the listing conversation, comparable prices and similar products.
- **Shopping and seller tools.** Conversation prompts, navigable product references, uploaded-image preview and visual results, listing assistance for creation and editing, and seller-scoped analytics with daily view bars and a data table.
- **Marketplace activity.** Buyer/seller checkout and fulfillment retain the existing server rules. Workspace tabs open directly from navigation. Orders have a progress indicator. Messages have timestamps, offer actions and conversation selection. Notices include read state and links for relevant orders or messages.
- **Listing management and administration.** The seller's listing workspace shows current status and supports editing or removal within current server rules. Admin routes share moderation navigation and retain trust review, catalogue categories, user management and dispute actions.
- **Account screens.** Shared form styling, labeled controls, explicit access-restricted and not-found views, account recovery and campus verification. Existing route permissions and session behavior retain their server authority.

The two backend changes support UI integration. Discovery responses select public image and delivery attributes from revalidated documents. `GET /api/products/mine` returns up to 100 current-user records through verified student authorization and disables caching. Ordinary product edits and uploads still use the existing endpoints. No payment, reservation, auth or AI inference algorithms were changed.

## Preview and verification

The local review frontend is `http://localhost:5196/`. The backend health check is `http://127.0.0.1:5096/health/ready`. The preview uses a fresh loopback replica set at port 27026, a separate database and SQLite file, and a development-only mock payment provider. The demo identities are buyer, seller and admin at the demo campus domain. Credentials are shared in the handoff rather than stored in tracked files. The ordinary developer setup is in [Local development](LOCAL_DEVELOPMENT.md).

Review captures are in the ignored `.phase5-review/` directory. The consolidated Edge test can reproduce the numbered captures with `CAMPUSMART_SCREENSHOTS`. Additional captures with the populated preview are prefixed `09-preview` through `15-preview`.

| Capture | File |
| --- | --- |
| Desktop homepage with demo listings | `09-preview-home.png` |
| Mobile homepage, light and dark | `03-home-mobile-light.png`, `02-home-mobile-dark.png` |
| Search and filters | `04-marketplace.png`, `15-preview-mobile-filters.png` |
| Product, checkout and messages | `10-preview-product.png`, `06-order.png`, `11-preview-messages.png` |
| Assistant and visual search | `07-assistant.png`, `12-preview-visual.png` |
| Seller listings, analytics and admin trust | `13-preview-seller.png`, `08-seller-analytics.png`, `14-preview-trust.png` |

```powershell
$env:CAMPUSMART_BROWSER_SMOKE='1'
$env:CAMPUSMART_AI_TEST='1'
$env:CAMPUSMART_VISION_TEST='1'
$env:CAMPUSMART_SCREENSHOTS=(Join-Path (Get-Location) '.phase5-review')
npm.cmd --prefix backend test
npm.cmd --prefix backend run lint
npm.cmd --prefix backend run typecheck
npm.cmd --prefix backend run build
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
.\.venv-discovery\Scripts\ruff check ai
.\.venv-discovery\Scripts\python -m unittest discover -s ai -v
git diff --check
```

The Edge suite checks the homepage for horizontal overflow at 1440, 1280, 1024, 768, 390 and 360 pixels. It switches and captures the mobile light/dark themes, then exercises discovery, details, server-backed cash confirmation, assistant and analytics. Separate preview walkthroughs cover real sign-ins, price filtering, image enlargement, wishlist, messaging and offers, actual image inference, listing assistance and submission with an image, and the administrative trust queue. Native modal Escape dismissal and explicit label selectors were exercised. Calculated contrast was 17.20:1 for the primary light text pair, 15.98:1 for the primary dark text pair, and 7.94:1 for the primary action pair. A complete WCAG 2.2 AA audit across every page and assistive technology remains open.

The local hero WebP is 136,148 bytes. The production build emitted 142.23 kB of gzip JavaScript and 9.38 kB of gzip CSS. Product images use the server's actual upload assets. Isolated fixtures use locally generated illustrations and listings without photos display a clearly labeled placeholder. The desktop and mobile captures were inspected against the supplied visual direction. Listing details enlarge the single photo currently supported by the data model. Browser loading performance remains unmeasured.
