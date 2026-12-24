# Database Schema

Current schema as built. The source of truth is `db/schema.ts` and the migrations
in `db/migrations/`; this document summarises the tables, the rules they enforce
and the rules the functions enforce. Gate C approved the core design
(`docs/decisions/0007-gate-c-approval.md`).

## Core entities

### businesses

- id
- name
- business_type (`cafe`, `retail`, or `other`)
- currency_code (default AUD)
- created_at
- updated_at

### business_members

- id
- business_id
- user_id
- role: `owner | staff | viewer` (decision 0018). Owner sees and changes everything;
  staff operates stock and edits the catalogue but never receives money;
  viewer is read-only and also never receives money.
- created_at

Writes go through `private.change_member_role` and `private.remove_member` (0027),
not the table: each function checks the owner role, locks the business, keeps at
least one owner and writes the member activity event. The roster reads through
`private.business_members_list`, which is also the only path to the member names and
emails in `auth.users` (the name is `raw_user_meta_data ->> 'full_name'`, 0036). Direct
`authenticated` INSERT/UPDATE/DELETE on the table is revoked;
admin approval keeps working because its function is definer-owned.

One account holds one employment relation (decision 0019): a `staff` or `viewer`
row may not coexist with any other membership, while several `owner` rows may. The
invite claim and `private.approve_signup_request` both enforce it (0033), and both
take a transaction-scoped advisory lock on the account before reading memberships, so
two concurrent grants cannot both pass. The unique index is
`(business_id, user_id)`, which permits the several-owned-businesses case on purpose.

### business_invites

- id
- business_id
- role: `staff | viewer` — an invite never carries ownership
- token_hash: SHA-256 of the link's token; the raw token is never stored
- email: the one address the link is for, lowercased and trimmed (decision 0020).
  Nullable only for links minted before `0030_invite_email_lock.sql`; minting now
  refuses a link without one, and `0034_invite_join_only.sql` expires every row that
  still had none (decision 0023)
- created_by, created_at, expires_at
- used_at, used_by (null until the link is claimed)

One row is one single-use link for one address (decisions 0019 and 0020). RLS is
enabled with **no policies** and no grants: minting, listing, revoking, previewing
and claiming all go through `private.create_business_invite`,
`business_invites_list`, `revoke_business_invite`, `business_invite_preview` and
`claim_business_invite`. The claim locks the row, refuses a used or expired link (a
link with no stored address reads as expired, so an unbound bearer link is never
claimable), refuses an account whose `auth.users.email` is not the stored address
(`28000`) — before writing `used_at`, so a forwarded link is not burned — and then
refuses an account with a `signup_requests` row still under review (`23505`: a
business registration of its own cannot be combined with a membership) and an
account that already holds any membership, the one-employment rule, before it
inserts the `business_members` row in the same transaction.

Minting refuses an address that already holds a membership (`23505`, decision 0021):
it reads `auth.users` by address and raises before the row is inserted, so no invite,
no event and no active slot is ever spent on a link the claim would refuse. The
same-business case says so; the other-business case says the address works elsewhere
without naming the business, which is not this owner's to know. It also refuses an
address with a registration still under review (`23505`, `0034`), because the claim
refuses that join for the same reason (decision 0023).

`business_invite_visitor` is the one read for a holder with no session: it is granted
to `app_user` directly, which is `noinherit` and cannot bypass RLS, so a connection
with no `set role` holds none of `authenticated`'s grants. It returns the link's
state and address, never the business, the role or the token; the application masks
the address before rendering it.

### categories

- id
- business_id
- name
- created_at

### products

- id
- business_id
- category_id
- name
- sku (unique per business)
- barcode (nullable; not unique, because pack sizes can share one)
- description
- unit_of_measure
- cost_price
- selling_price (nullable)
- reorder_level
- target_stock_level (nullable; reorder suggestions aim for this level, default
  twice the reorder level)
- image_path (nullable; no upload screen yet)
- is_archived
- created_at
- updated_at

### suppliers

`lead_time_days` is the supplier-wide fallback; a `product_suppliers` row can
override it for one product.

- id
- business_id
- name
- contact_name
- email
- phone
- address
- notes
- lead_time_days (nullable, 0–365 calendar days)
- is_archived
- created_at
- updated_at

### product_last_price (view)

One row per business, product and supplier: the unit cost and `received_at` of the
most recent non-null receipt line, derived from `purchase_receipt_lines` joined to
its receipt and order. `security_invoker`, so it obeys the caller's RLS. The
product panel reads its last paid price from this view, so there is one definition
of the figure; price history is the same join without `DISTINCT ON`, read
newest-first with a limit. No price table exists and no backfill is needed.

### product_suppliers

Which suppliers can supply a product, and on what terms. This replaced
`products.supplier_id` and `products.supplier_sku` in migration `0019`.

- id
- business_id
- product_id
- supplier_id
- supplier_sku (nullable; the supplier's own code, unique per supplier,
  case-insensitive)
- lead_time_days (nullable, 0–365; overrides `suppliers.lead_time_days`)
- is_default
- created_at
- updated_at

Exactly one default is allowed per product, enforced by the partial unique index
`product_suppliers_one_default`. The default link is what the catalogue, inventory,
dashboard and stock report name. Every link is a supplier the product can be
ordered from, including alternates. `supplier_sku` lives here, not
on `products`, because the same product has a different code at each wholesaler.
The supplier's lead time remains the fallback when a link's value is null.

The product form requires a default supplier. A link can be removed only when it
is not the default and the product is not on an open order from that supplier.

### Single stock location

There is one stock location per business (decision 0007, DC10). No
`inventory_locations` table exists; `stock_movements.location_id` stays null.

### stock_movements

- id
- business_id
- product_id
- location_id (nullable)
- movement_type (`opening`, `received`, `stock_in`, `stock_out`, `adjustment`)
- quantity_delta (signed numeric)
- reason (nullable)
- reference_type (nullable)
- reference_id (nullable)
- unit_cost (nullable)
- created_by (nullable)
- created_at

The movement ledger is the source of truth. Decide and document how opening balances and corrections are represented.

### purchase_orders

- id
- business_id
- supplier_id
- order_number
- status
- ordered_at (nullable)
- expected_delivery_at (nullable)
- notes
- created_at
- updated_at

### purchase_order_lines

- id
- business_id
- purchase_order_id
- product_id
- quantity_ordered
- unit_cost
- created_at
- updated_at

### purchase_receipts

- id
- business_id
- purchase_order_id
- received_at
- notes
- received_by (nullable)
- receipt_number: `RCPT-0001`, unique with `business_id` (0041)
- delivered_by (nullable): who handed the goods over, 1–120 characters once trimmed
  (0041, decision D9)
- idempotency_key: one key per submit, unique with `business_id`

A receipt is append-only: `authenticated` holds no INSERT, UPDATE or DELETE grant,
and `private.receive_purchase_order` is the only writer. The number is allocated in
that transaction from `business_receipt_counters`, so a repeat submit returns the
first receipt and its number without consuming another, and two receivers queue on
the counter row instead of drawing the same number. Numbers are never reused, and a
refused delivery does not spend one; existing rows were numbered in received order
by `0041`.

### business_receipt_counters

- business_id (primary key)
- last_number (default 0)

One row per business, created with its first receipt. `UPDATE … RETURNING
last_number` is the lock — never `max(receipt_number) + 1`. Members may read it; only
the receiving function writes it, and the demo reset deletes it with the receipts so
numbering restarts at `RCPT-0001`.

### purchase_order_attachments

- id
- business_id
- purchase_order_id (composite FK to `purchase_orders (business_id, id)`)
- purchase_order_line_id (nullable; composite FK to `purchase_order_lines`)
- storage_path: `{business_id}/purchase-orders/{order_id}/{uuid}.jpg`
- mime_type: JPEG, PNG or WebP (no SVG, decision D8)
- size_bytes: at most 307,200 (300 KiB)
- width, height: at most 1600 px on each edge (decision D10)
- caption (nullable, up to 200 characters)
- created_by, created_at

A photo has one scope. With `purchase_order_line_id` set it was taken for that line
(at most two); null means it belongs to the delivery as a whole (at most three).
Photos belong to the order so they can be uploaded while the delivery is being
received, but each is cited by exactly one receipt, so the sheet prints it once —
the earlier order-wide gallery cited every photo from every delivered line and
printed the same two photos once per line. Objects live in the private `attachments`
bucket and are shown through short-lived signed URLs; the app never renders them
through an image optimiser. Checks pin the path to the row's own business and order,
and to the downscaled limits, because the browser is not the authority.
`authenticated` may insert (as itself, owner or staff) and delete (owner any, staff
only its own), never update. The two-per-line and three-per-delivery caps are route
rules repeated by the receiving function, not database constraints; a photo line
deleted by a draft edit takes its photos with it (cascade).

### purchase_receipt_line_evidence

- id
- business_id
- receipt_line_id (composite FK to `purchase_receipt_lines`)
- attachment_id (composite FK to `purchase_order_attachments`)
- created_at

Unique on `(receipt_line_id, attachment_id)`: linking, not copying. The attachment
side is `ON DELETE RESTRICT`, so a photo a receipt cites cannot be removed from the
order (R10); the receipt side cascades. Written only by the receiving function, in
the transaction that writes the line, and only for a photo taken for that same order
line: the function refuses a photo scoped to another line, and one a receipt already
cites.

### purchase_receipt_photos

- id
- business_id
- receipt_id (composite FK to `purchase_receipts`)
- attachment_id (composite FK to `purchase_order_attachments`, RESTRICT)
- created_at

Unique on `(receipt_id, attachment_id)`: the delivery's own photos, cited by the
receipt rather than by a line, so the sheet prints them once after the lines. Written
only by `private.receive_purchase_order` in the same transaction as the receipt;
members may read. The demo reset removes them with the receipt.

### business_document_settings

- business_id (primary key)
- logo_path: `{business_id}/branding/…`, PNG or WebP
- document_address, abn, document_email: the printed letterhead; the address is
  also the future Reply-To
- receipt_footer
- receipt_show_amounts, receipt_include_evidence, receipt_show_signatures
  (booleans, default true). `receipt_show_amounts` hides money for an owner but
  never reveals it to staff or a viewer.

One row per business (decision D6), created by the settings screen on first save; a
business without one falls back to the wordmark and the defaults. Owner-only writes.
`receipt_show_amounts` can hide money for an owner but can never reveal it to staff
or a viewer — that stays the role rule of decision 0018.

### purchase_receipt_lines

- id
- business_id
- receipt_id
- purchase_order_line_id
- quantity_received
- unit_cost (nullable)

A receipt should generate the corresponding stock movement(s) within the same transaction.

### signup_requests and platform_admins

Platform-level tables with no `business_id`. `platform_admins` lists who may review
registrations; admins are not a tenant role. `signup_requests` holds one row per
applicant (unique on `user_id`): name, email, requested business name and type,
`status` (`pending | approved | rejected`), the business created on approval,
the admin note and who decided. RLS lets an applicant read their own row and insert
a pending row with no decision columns; only a platform admin may update. Approval
and rejection go through `private.approve_signup_request` and
`private.reject_signup_request` (decisions 0012 to 0014, 0022).

### demo_accounts

Platform-level table (no `business_id` column of its own; `business_id` points at
the one business the demo account owns) for admin-created demo accounts
(decision 0027): `user_id` (PK, the inert `auth.users` row), `business_id`
(unique), `dataset` (`cafe | retail`), `created_by`, `created_at`, and the single
current link: `token_hash` (SHA-256, unique when present), `token_created_at`,
`token_expires_at` (a chosen time in the future, at most 30 days after creation, or null for a link that never expires; `0046`, `0047`), `token_created_by`. RLS is
enabled with no policies and no grants; the functions are the only path.
`private.create_demo_account`, `create_demo_token`, `list_demo_accounts` and
`delete_demo_account` are platform-admin guarded; `delete_demo_account` removes
only listed demo accounts and deletes the business rows, business and auth user
in one transaction. `private.demo_access_session(token_hash)` is granted to
`app_user` alone and returns an active demo identity while the link is live,
including a link with no expiry (`token_expires_at` null). `private.seed_demo_payload` is the shared insert helper behind
`reset_demo_business` and demo account creation.

### activity_log

Who changed what, append-only: the application role may insert and read, never
update or delete. Each event carries `business_id`, an action (product, supplier,
purchase order, receipt, stocktake, import and member/invite events), an entity
type and id, a short summary and actor fields. It is written in the same
transaction as the change it records. Invite and member events are owner-visible
(decisions 0024 and 0035 to 0039).

### stocktake_sessions and stocktake_lines

A counted sheet with a `reference` (`ST-0001`), status (`draft | completed |
cancelled`), the filter scope and, per line, the expected quantity at creation,
the counted quantity, and the on-hand and applied delta written at completion.
Writes go through `private.create_stocktake`, `private.save_stocktake_counts` and
`private.complete_stocktake`; completing posts one ledger adjustment per product
whose count differs (`counted - current`). The application role reads only.

### csv_imports

One row per completed CSV/XLSX import (`kind`: `products | suppliers`), holding
filename, idempotency key, row counts, the created names summary and the
duplicate lock. Read-only for the application role; `private.import_products` and
`private.import_suppliers` are the only writers and are owner-only (decision 0028).

## Integrity requirements

- Use numeric/decimal types for money, not floating-point.
- Quantities should support fractional units where relevant.
- Prevent negative ordered or received quantities.
- Prevent duplicate SKU within a business if that is the chosen business rule.
- Ensure all referenced records belong to the same business.
- Use foreign keys and appropriate delete/archive behaviour.
- Index common lookups: business_id, product_id, supplier_id, status, created_at, SKU, and foreign keys as appropriate.
- Define whether archived products can still appear in historical purchase orders and stock movements.
- Define a consistent purchase order status transition model.

## Stock calculation

Current stock is derived from the sum of stock movement deltas by the
`product_stock` view (decision 0007, DC2). No cached quantity column exists.

Never let an ordinary product edit silently change stock quantity.

## Purchase receiving transaction

The receiving operation should:

1. Lock or otherwise safely coordinate the purchase order and relevant lines.
2. Validate the requested received quantities, the discrepancy reason and the
   evidence photos (each must belong to this business and this order).
3. Take the next receipt number from the business counter (`UPDATE … RETURNING`),
   then insert the receipt and its lines.
4. Link the chosen photos to their receipt lines, without copying an object.
5. Insert stock movements for accepted quantities only.
6. Update any stock cache if one exists.
7. Recalculate line outstanding quantities and order status.
8. Commit atomically.

Test concurrent receiving and duplicate submission protection if feasible.

## Tenant isolation

Every query and mutation must be constrained by the user's business membership. Implement RLS policies and verify them with tests or controlled test accounts.
