# Implementation Status

Current state of the app. Keep this file short and true; the decision
records in `docs/decisions/` and Git history hold the detail of how it got here.
Open gaps and risks live in `docs/known-limitations.md`.

## Overall status

The app is built and runs on `main`. Phases 0 to 6 are complete and
Gates A to D are approved. Phase 7 (customer validation, `docs/customer-validation.md`)
has not started.

The app is **inventyo** (`docs/decisions/0028-inventyo-rename.md`, amending
`docs/decisions/0026-inventoryo-brand.md`).

### What is built

- **Accounts and access.** Sign-in, registration held for manual approval, an
  awaiting-approval screen, a platform-admin panel (registrations, accounts,
  businesses, demo accounts), three business roles (owner, staff, viewer) with
  money owner-only, team management, single-address invite links with a join
  page, and demo accounts opened by a token link with a chosen expiry or no expiry instead of
  sign-in (create, replace link, delete account; decisions 0027).
- **Catalogue.** Products and categories, archive and restore, suppliers with
  multiple suppliers and prices per product, product labels, barcode and QR
  scanning, and CSV/XLSX import of products and suppliers with preview and
  history.
- **Stock.** An append-only movement ledger as the source of truth, stock in,
  stock out, reasoned adjustments, stocktake sheets, and reorder suggestions.
- **Purchasing.** Purchase orders with line items, ordering, cancelling, closing
  short, full and partial receiving in one transaction, duplicate-receive
  protection, receiving discrepancies, delivery and line photos, and numbered
  receipts with a printable sheet, letterhead, logo, footer and print options.
- **Reporting.** Dashboard, stock, low-stock, movement, order-status and
  valuation reports, CSV export, and an activity log.
- **Settings.** Team and invites, branding and letterhead, and receipt options.
- **Platform.** Next.js 16 App Router on React 19, Postgres via local Supabase
  with Drizzle migrations, RLS tenant isolation with the request path running as
  `app_user`, a proxy that verifies the session once per request, and CI that
  runs the gates, unit tests, database tests, build, performance budget, smoke
  and end-to-end tests.

### What is not built

- Product image upload (`products.image_path` exists; no screen writes it).
- Password reset.
- Supplier CSV export and an import/export round-trip.
- Global search and keyboard shortcuts from the design prototype.
- Social sign-in and enterprise SSO (deferred in decision 0012).
- Custom SMTP for Supabase Auth email (open decision D2; see
  `docs/known-limitations.md`).

## How the plan ran

| Phase                   | Outcome                                                                                                                                                                                                                                                                                                                                            |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0. Repository discovery | Starting repo and conventions inspected.                                                                                                                                                                                                                                                                                                           |
| 1. Product research     | Competitor research, personas, requirements and scope baseline; Gate A approved (decisions 0002, 0004).                                                                                                                                                                                                                                            |
| 2. Design exploration   | Three interactive directions; Direction C chosen, revised the same day; Gate B approved (decision 0006). The chosen direction is recorded in `docs/design-exploration.md`.                                                                                                                                                                         |
| 3. Architecture         | Architecture, schema, RLS, stock ledger and receiving transaction approved; Gate C approved (decision 0007).                                                                                                                                                                                                                                       |
| 4. Infrastructure       | Local Supabase, hosted Supabase project, Vercel stage and CI migration gate set up; Gate D approved (decision 0008).                                                                                                                                                                                                                               |
| 5. Implementation       | Core slices (shell, auth, products, suppliers, ledger, purchase orders and receiving, dashboard, reports and CSV export) and extension slices (supplier facts, receiving discrepancies, activity log, stocktake, reorder suggestions, multiple suppliers, scanning, CSV import, roles and invites, receipt documents and photos, dictation) built. |
| 6. Validation           | Core journeys walked, tenant isolation and duplicate receiving checked, responsive and error states checked, stage deployment verified.                                                                                                                                                                                                            |
| 7. Customer validation  | Not started.                                                                                                                                                                                                                                                                                                                                       |

## Verification

- Quality gates: `npm run check`, `npm run test`, `npm run build`,
  `npm run secrets:check`; database tests: `npm run test:db`.
- CI (`.github/workflows/ci.yml`) runs migrations, the `app_user` role setup,
  seeds, unit and database tests, build, the performance budget, smoke and
  end-to-end tests against a started server.
- A Vercel stage deployment exists at `https://inventyo.vercel.app`
  (decision 0008). Hosted migration state is not tracked here; check it before a
  hosted demo.
- Each feature was verified when it landed by the gates and, where recorded, a
  browser walk. Items that were not verified, or were verified only in tests or
  in one browser, are listed in `docs/known-limitations.md`.

## Next step

Customer validation (Phase 7): demo the app to one or two potential
customers and record the sessions in `docs/customer-validation.md` and the
lessons in `docs/mvp-recommendations.md`.
