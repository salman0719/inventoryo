# inventoryo

A disposable pre-MVP inventory and purchasing prototype for small-to-medium
Australian businesses, built to validate demand before investing in a production
MVP. The code may later be discarded; the learning, workflows, design decisions,
customer feedback and technical lessons are kept in `docs/`.

The demo ships two switchable business datasets on one generic inventory engine:
**Demo Cafe** and **Demo Retail**.

## Start here

1. Read `AGENTS.md` completely — it carries the binding rules and approval gates.
2. Read `docs/product-requirements.md` and `docs/implementation-status.md`.
3. Record material choices in `docs/decisions/`.
4. Do not skip approval gates.

## Current state

Phases 0 to 6 are complete and Gates A to D are approved. The prototype runs on
`main` and is branded **inventoryo** (`docs/decisions/0026-inventoryo-brand.md`).

Built: sign-in, registration with manual approval, a platform-admin panel, three
roles (owner, staff, viewer) with invite links and a team screen; products,
categories, multiple suppliers per product, barcode and QR scanning, product
labels, and CSV/XLSX import; an append-only stock ledger with stock in/out,
adjustments, stocktake and reorder suggestions; purchase orders with partial and
full receiving, discrepancies, delivery photos and numbered printable receipts
with letterhead and print options; dashboard, reports with CSV export, activity
log and settings.

Not built: product image upload, password reset, supplier CSV export, global
search, SSO and custom SMTP for email. Details and open risks are in
`docs/known-limitations.md`.

A Vercel stage deployment exists at `https://inventory-stage.vercel.app`
(decision 0008). Hosted migration state is not tracked here; check it before a
hosted demo. Phase 7 (customer validation) has not started.

## Stack

- Next.js 16 App Router, React 19, TypeScript strict, Tailwind 4
- Postgres 17 via local Supabase; Drizzle schema in `db/schema.ts`
- Supabase Auth and Storage
- npm + Node 22 (`.nvmrc`), Vitest, Playwright

Keep the architecture simple. Do not introduce Redis, microservices, a separate
backend service, UploadThing, Better Auth or other services unless a concrete
requirement justifies it and the user approves (decision 0005).

## Running it

```bash
npm install
npm run db:start      # local Supabase stack (Docker required)
npm run new:ports     # writes .env.local with free ports (never reuse an existing one)
npm run db:migrate
npm run db:seed:auth && npm run db:seed
npm run dev           # reads PORT from .env.local
```

Quality gates: `npm run check`, `npm run test`, `npm run build`,
`npm run secrets:check`. Database tests: `npm run test:db`. End-to-end and smoke:
`npm run smoke`, `npm run test:e2e` against a started server. Seeding an existing
account uses the guarded CLI `npm run db:seed:account -- --help` (dry run by
default, exact UUID and confirmation phrase required).

## Repository documents

| File                             | Purpose                                                |
| -------------------------------- | ------------------------------------------------------ |
| `AGENTS.md`                      | Operating instructions, stack rules, approval gates    |
| `docs/product-requirements.md`   | Product vision, scope, workflows, exclusions           |
| `docs/product-scope.md`          | Short in/out-of-scope summary                          |
| `docs/personas.md`               | Hypothesis personas and jobs to be done                |
| `docs/competitor-research.md`    | Public-source competitor research and constraints      |
| `docs/design-exploration.md`     | Chosen design direction and design system              |
| `docs/technical-architecture.md` | Architecture and implementation principles             |
| `docs/database-schema.md`        | Schema, integrity rules and tenant isolation           |
| `docs/decisions/`                | Decision log, one file per decision                    |
| `docs/implementation-status.md`  | Current state, completed plan and verification         |
| `docs/known-limitations.md`      | Open limitations, gaps and risks                       |
| `docs/customer-validation.md`    | Demo scripts and customer interview notes              |
| `docs/mvp-recommendations.md`    | Lessons and recommendations for a later production MVP |

## Definition of success

A potential customer can use the demo without coaching to:

1. Find a product and understand its current stock.
2. Identify a low-stock item.
3. Create a purchase order for a supplier.
4. Receive all or part of that order.
5. See the stock ledger and current quantity update correctly.
6. Record a manual adjustment such as wastage or a stock count correction.
7. Understand recent activity from the dashboard and reports.

The demo should look credible, work on desktop and mobile, and allow switching
between the Cafe and Retail datasets without cross-business data leakage.
