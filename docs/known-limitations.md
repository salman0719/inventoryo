# Known Limitations and Risks

Open limitations, gaps and unverified items of the app. Resolved items and
dated slice notes were removed on 2026-12-22; Git history holds them. Keep this
list current and short, with severity, workaround and whether it blocks a demo.

## Product and validation

| Limitation or risk                                                                                                        | Severity | Workaround                                                        | Blocks demo?    |
| ------------------------------------------------------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------- | --------------- |
| No customer validation yet: personas and demand are hypotheses                                                            | high     | Run Phase 7 sessions with `docs/customer-validation.md`           | No              |
| Cafe depth: no recipes or POS depletion, so the cafe demo covers purchasing, receiving, wastage and count correction only | high     | State that limit in the walkthrough; do not imply usage tracking  | No              |
| Product image upload is not built (`products.image_path` exists, no screen writes it)                                     | low      | Products show without an image                                    | No              |
| Password reset is not built (no forgot/reset routes; `/auth/confirm` accepts the token)                                   | medium   | A platform admin assists; reset needs its own slice               | No for the demo |
| Supplier CSV export and the import/export round-trip are not built                                                        | low      | Reports export CSV; product and supplier import work one way      | No              |
| Global search and keyboard shortcuts from the design prototype are absent                                                 | low      | Every control is a visible link, button or form                   | No              |
| Social sign-in and enterprise SSO are not built                                                                           | low      | Email/password plus approval is the only path (decision 0012, D8) | No              |

## Auth, email and admin

| Limitation or risk                                                                                                                                                                                | Severity | Workaround                                                                                                    | Blocks demo?          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------- | --------------------- |
| No custom SMTP (decision D2): the built-in Supabase mailer sends two emails an hour per project and only to the organisation's team, so a real invitee or registrant cannot confirm their address | high     | Use seeded or local accounts for demos; connect SMTP before inviting real people                              | Yes for real sign-ups |
| Confirmation link origin: the code prefers the request origin over `APP_URL`, but no real confirmation email has been re-checked since that fix                                                   | medium   | Check one sign-up on the stage before relying on email                                                        | Until re-checked      |
| Admin decisions have no audit trail beyond `decided_by` and `decided_at`; nothing records which reviewer confirmed an address                                                                     | low      | Read the signup request row                                                                                   | No                    |
| `/auth/confirm` logs a failed request insert and continues, so a transient database error looks like "no business"                                                                                | medium   | Retry the confirmation; check server logs                                                                     | No                    |
| No one is notified when a registration arrives                                                                                                                                                    | medium   | Check `/admin/registrations` by hand                                                                          | No                    |
| A demo link is a bearer credential: anyone holding it (or the browser cookie) has the demo owner's access until the one-day expiry, replacement or account deletion                               | medium   | Send it like a password; replace the link or delete the account in `/admin/demos`                             | No                    |
| Deleting a demo account removes database rows and the auth user only; attachment objects in storage (logo, order photos) uploaded during the demo are not deleted                                 | low      | Delete nothing sensitive in a demo, or clean the `attachments` bucket by the old `business_id` prefix by hand | No                    |
| Demo token link and admin dialogs have unit/database coverage and a build, not a browser walk                                                                                                     | medium   | Walk create, open, expire, replace and delete once on the target machine                                      | No                    |

## Stock, purchasing and receipts

| Limitation or risk                                                                                                                                                                        | Severity | Workaround                                                                                | Blocks demo?          |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------- | --------------------- |
| A wrong receipt cannot be undone in the app                                                                                                                                               | medium   | The ledger is append-only; post a reasoned adjustment for the difference                  | No                    |
| Receipts keep the ordered unit cost; a price change at delivery is not captured                                                                                                           | medium   | Edit the order line before receiving                                                      | No                    |
| Movement dates and report date filters use the server timezone; no per-business timezone                                                                                                  | low      | Demo runs on one machine                                                                  | No                    |
| No side-by-side supplier price or lead-time comparison                                                                                                                                    | medium   | The product panel lists each supplier's code, lead time and last-paid history             | No                    |
| No pack-size or supplier-unit conversion                                                                                                                                                  | medium   | Quantities are ordered in the product's unit of measure                                   | No                    |
| Stocktake: one person counts and completes; no second count, approval or variance note; cancelling a draft sheet is not wired                                                             | medium   | Keep the draft open or complete it; an abandoned draft stays open                         | No                    |
| Activity log has no date filter and no export                                                                                                                                             | medium   | Area filters, day grouping and pagination only                                            | No                    |
| Line and delivery photos: pending photos stay until the next delivery uses them; caps are two per line and three per delivery                                                             | low      | The receive form lists pending photos and allows removal                                  | No                    |
| Printed receipt checked only in Chromium's A4 PDF, with no physical printer                                                                                                               | medium   | Check one other browser and a printer before a paper demo                                 | No                    |
| Dictation uses the browser's Web Speech API: unverified with a real microphone, Chromium sends audio to Google's speech service, Firefox cannot dictate, and the button is a 26 px target | high     | Test one short reason in Chrome on the demo machine; keep the prop off sensitive fields   | No                    |
| No physical Android or iPhone camera was used for scanning; labels encode the origin they were printed from                                                                               | medium   | Keep manual entry visible; print labels from the deployed origin and test the demo device | Yes for a camera demo |
| Product labels print only the default supplier's code; barcodes are free text with no checksum                                                                                            | low      | Open the product panel for other suppliers                                                | No                    |

## Mobile and interface

| Limitation or risk                                                                                 | Severity | Workaround                                             | Blocks demo? |
| -------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------ | ------------ |
| Reports tables are wider than a phone; report tabs wrap to two rows at 390 px                      | low      | Each report scrolls inside its frame                   | No           |
| A phone still pages 50 records, not 20 with "Load more", and search applies on submit              | low      | Press Enter or Apply filters                           | No           |
| A purchase order keeps its Order, Cancel and Receive actions in the scrolling body (decision 0011) | medium   | Close is pinned; scroll the lines to reach the actions | No           |
| Safe-area insets and phone sheets were measured in desktop Chromium, not on a real phone           | medium   | Check one phone before a phone demo                    | No           |
| "Try again" after a database restart may need a reload                                             | low      | Reload the page                                        | No           |

## Operations and hosting

| Limitation or risk                                                                                                               | Severity | Workaround                                                                          | Blocks demo?      |
| -------------------------------------------------------------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------- | ----------------- |
| The Supabase Free plan pauses after a week idle                                                                                  | medium   | Wake the project before a demo, or upgrade for the validation month (decision 0008) | Yes if paused     |
| Hosted migration state is not recorded in these docs                                                                             | medium   | Run `npm run db:migrate:hosted` and check before a hosted demo                      | Until checked     |
| `db:seed:account` replaces data with no undo and no audit; the operator must pick the right UUID and confirmation phrase         | high     | Dry run first, take a backup, and read the target and row counts                    | No for local demo |
| Brand: the rail tile, phone header and admin header placements were not seen in a browser because local Supabase was not running | low      | Sign in once and check the three placements                                         | No                |
| Invite, join and receipt-document paths have some states covered by tests only                                                   | low      | Walk one invite and one receipt on the demo machine                                 | No                |
