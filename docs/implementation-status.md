# Implementation Status

Keep this file current. Do not report a task as complete until it has been verified.

## Overall status

- Current phase: Phase 6 (validation). Slices 1 and 3–9 are committed — shell/selector,
  Supabase Auth with the authenticated `app_user` request path, products and
  categories, suppliers, the stock ledger with inventory screens, purchase orders
  with transactional receiving, the dashboard, and reports with CSV export. The
  Supabase account `owner@cafe.test` is linked to the local Demo Cafe, so signing in
  with it renders real catalogue data. Slice 2's reset function is committed as
  `906a7c2`; its Settings panel was removed on 2026-11-26 and demo seeding now
  runs through the guarded `db:seed:account` CLI. Every Phase 5 slice is now built
  apart from product images, with product and supplier CSV import built on
  `feat/csv-import` (H1 and H2). Extension slices A–H are built on stacked feature branches: supplier facts,
  receiving discrepancies, the activity log, stocktake, reorder suggestions,
  multiple suppliers per product, barcode/QR scanning, and product and supplier
  CSV import.
  Phase 6a is committed as `a392ca2`, and the product,
  supplier, stock and purchase-order journeys were walked in the browser on
  2026-11-22: defects D1–D3 are fixed (`0ef1b41`, `b368be9`, `1219908`)
- Current deployment: Vercel stage at `https://inventory-stage.vercel.app`
  (public, no deployment protection; serves `main` at `fca2d18`, with the hosted
  Supabase database seeded through `db:seed:hosted` and migrated through `0024` —
  25 tracked)
- Brand applied, 2026-12-22, branch `feat/inventoryo-brand` (off `main` at
  `9682887`): the app is **inventoryo** and uses the Restock mark (Option K),
  per `docs/decisions/0026-inventoryo-brand.md`. Package renamed from
  `saas-shell-starter`; rail carries the 32 px tile and the phone header, auth,
  invite and awaiting cards carry the tile + wordmark lockup through
  `src/components/brand.tsx`; admin header carries the lockup with its label;
  page titles, error and not-found copy, home labels and the manifest read
  inventoryo. Icons: `src/app/favicon.ico`, `src/app/icon.svg`,
  `src/app/apple-icon.png`, `public/icons/*` and `public/manifest.webmanifest`
  (manifest excluded from the proxy matcher). Gates: check 0, test 424/424 in 59
  files, build 0, secrets 0. Seen in the browser: `/sign-in` at 1280 and 390 px
  shows the lockup, title “Sign in — inventoryo”, manifest and icon links in the
  head, and all icon/manifest URLs answer 200 without a redirect (manifest not
  bounced to sign-in). Not seen: signed-in screens (rail tile, phone header, admin
  header), because local Supabase was not running (Docker daemon off).
- Staff and roles, 2026-12-03: `docs/decisions/0018-staff-and-roles.md` accepts a
  three-role model — owner, staff, viewer — with money owner-only, staff operating
  stock and editing the catalogue without prices, and viewers read-only. People are
  attached only in the platform-admin panel; there is no invitation flow. Owners may
  change a role or remove an existing member, with a last-owner guard. S0 was the
  documentation reversal only; the code slices are recorded below as they land.
- Staff and roles S1, 2026-12-03: prices are owner-only in the query layer. The
  product, stock, order, report and dashboard queries take a `canSeePrices` flag
  and select `null` for every money column otherwise; the pages pass the signed-in
  role's predicate. A staff product edit preserves the stored cost and selling
  price, and staff/viewer catalogue writes follow the same predicates. Gates: check
  0, test 312/312 in 40 files, build 0, secrets 0; the new database test
  `tests/db/staff-prices.test.ts` runs the real functions as owner and staff (6/6).
  Not walked in a browser as staff.
- Staff and roles S2, 2026-12-03: Settings has a Team card showing every member,
  with the role and a remove action for the owner. Migration `0027_team_members.sql`
  adds `private.business_members_list`, `private.change_member_role` and
  `private.remove_member`; the two writes lock the business, keep at least one owner
  and record `member.role_changed` / `member.removed`. Direct membership writes are
  revoked, so the functions and admin approval are the only paths. Gates: check 0,
  315 unit tests in 41 files, build 0; membership database tests 10/10, and the
  approval, tenant-isolation and activity suites re-ran 31/31. The Team card was not
  walked in a browser: the local preview had no signed-in session.
- Staff and roles S3, 2026-12-03: imports are owner-only at both boundaries. The
  page and both actions use `canImport`, and migration `0028_import_owner_only.sql`
  adds an owner trigger on `csv_imports` so a staff or viewer call fails with
  `42501` even if a future action forgets the predicate. The remaining write paths
  were audited: stock movements and stocktakes now state `canWriteStock` in their
  actions (the database already refused a viewer), categories, suppliers and
  product links use `canEditCatalogue`, and a staff product save keeps the stored
  prices. Gates: check 0, 315 unit tests in 41 files, build 0, secrets 0; the full
  database suite re-ran 189/189, with staff and viewer refused by both import
  functions. The staff screens were not walked in a browser.
- Staff and roles S4–S6, 2026-12-03: people join by invite link. Decision 0019
  supersedes 0018's “no invitation flow”: an owner mints a link and is the courier,
  because the built-in mailer cannot reach an outside address. `0029_business_invites.sql`
  adds `business_invites` (SHA-256 of the token only, role staff or viewer, expiry,
  used_at/by) with RLS enabled and no grants, plus `private.create_business_invite`,
  `business_invites_list`, `revoke_business_invite`, `business_invite_preview` and
  `claim_business_invite`. Claims enforce one use, expiry and the one-employment rule —
  a staff or viewer membership cannot coexist with any membership, while several
  owned businesses remain allowed — and mint, revoke and claim write `invite.*`
  activity events. Settings → Team holds the owner's card: make a seven-day link (ten
  active at most), copy it once, revoke it. `/invite/<token>` shows the business and
  role to a signed-in holder and offers registration or sign-in otherwise; the invite
  hash rides in the sign-up metadata and `/auth/confirm` claims it, with
  `/invite/failed` for a refusal. Registration from a link asks for no business name.
  **Gates:** `npm run check` 0, `npm run test` 324 passed in 42 files, `npm run build`
  exit 0, `npm run secrets:check` ok; the new database suite is 11/11.
  **Walked in a browser (localhost:25000):** the owner minted a link in Settings; a
  signed-out browser got 200 from it with both ways in; `/register?invite=…` rendered
  “Join your team” with no business field; signing in returned to the link, “Join Demo
  Cafe as Staff” created the membership, and the row read used in the database. The
  probe removed the membership and the invite afterwards. The invitee's sign-up itself
  was not submitted — that spends the mailer allowance — so the confirmation-to-claim
  path is covered by tests, not by a real email.
  **Cleaned up:** the walkthrough artifacts from the earlier staff demo were removed
  (one phantom registration, two memberships, the applicant's local auth row); Demo
  Cafe's roster is the two owners and the seeded staff identity again.
- Staff and roles S7, 2026-12-03: an invite link names one address. Decision 0020
  amends 0019's bearer link: `0030_invite_email_lock.sql` adds
  `business_invites.email` (lowercased, nullable only for links minted before it) and
  replaces `create_business_invite` with a five-argument version that refuses a link
  without a valid address, so no new unbound link can exist. `claim_business_invite`
  refuses any other account with `28000` before it writes `used_at`, which keeps a
  forwarded link usable by the person it names; `business_invite_preview` reports
  `wrong-email`, and `business_invites_list` returns the address so an active link
  reads "for dana@example.com". The signed-out page and the registration form need
  the address before an account exists, so `private.business_invite_visitor` is the
  project's only anonymous database path: it runs as `app_user` with no `set role`
  (`noinherit`, no bypassrls), is granted to that role directly, and returns only the
  link's state and address. Registration compares the typed address with the link's
  before calling Supabase, so a typo does not spend a confirmation email, and a claim
  refused on the address after confirmation lands on `/invite/failed?reason=email`.
  The address is never rendered unmasked and never written to the activity log.
  **Gates:** see the entry below; the screens were not walked in a browser for this
  slice.
- Staff walkthrough and the attach fix, 2026-12-03. The staff screens were walked in
  a browser after all, and the earlier “streamed Suspense” stalls were a dev-origin
  fault: the browser was opened on `http://127.0.0.1:25000` while `next dev` calls
  itself `localhost`, and Next 16 blocks its dev resources cross-origin, so the RSC
  payload never arrived, React never hydrated and every screen stayed on “Loading
  business / Loading page” (the `AuthApiError: Invalid Refresh Token` in the server
  log was a consequence of the dead cookie, not the cause). On
  `http://localhost:25000` the same session hydrates and paints. Seventeen staff
  screens were captured at 1280px full page (`local/staff-roles/screenshots`,
  untracked): no price columns in the product, inventory, order or report reads, a
  read-only order panel, a read-only roster, and `/import` refusing with “Imports are
  limited to the owner”.
  The creation flow was then walked end to end: register → `/admin/accounts`
  **Confirm address** → registration filed → `/admin/registrations` → search “Demo
  Cafe” → attach as **Staff** → “No new business was created” → Settings → Team shows
  the member. That walk exposed a real defect: `approvalSchema` validated
  `businessId` with `z.uuid()`, whose RFC 9562 variant rule rejects the seed's
  memorable ids (`11111111-…`), so every attach to a seeded business redirected with
  `?error=invalid`. Fixed in `3856c6a` (`z.guid()`, matching what the `uuid` column
  accepts) with a regression test. Gates: check 0, 316/316 unit in 41 files, build 0,
  secrets 0. Because the confirmation email cannot be opened from this machine, the
  applicant's hosted account id and sign-up metadata were mirrored into the local
  auth shim (`local/staff-roles/bridge-applicant.ts`, untracked); the Confirm-address
  step and everything after it is the app's own path.
- Invites refuse an existing member S8, 2026-12-03: an owner could mint a link for an
  address that already held a membership. The claim refused it with `23505` before
  `used_at`, so the link was not burned but was active, unclaimable, counted against the
  ten slots and had promised the holder a join. `0032_invite_refuses_existing_member.sql`
  moves that refusal to the mint: `create_business_invite` reads `auth.users` by address
  and raises before inserting — “That address is already in this business.” or “That
  address already works in another business…”, which names no business, because the
  owner asking is not entitled to know another employer (the claim still names it, to
  the member). A refusal writes no invite, no `invite.created` event and spends no slot.
  `claimInviteByHash` now passes the function's own `message` through instead of
  substituting a fixed sentence, so the same-business case no longer reads “remove it
  there first”; `createInvite` maps `23505` to a new `already-member` reason and the
  Settings action renders that sentence. Decision 0021 records it. **Gates:** check 0,
  331 unit tests in 42 files, database suite 207 in 21 files, build 0, secrets 0. The
  application path was proved by a probe against Demo Cafe (`createInvite` returned
  `already-member :: That address is already in this business.`, and a new address still
  minted); the panel's rendering of it was not observed, because every business-scoped
  page stayed on its loading fallbacks in the browser after the build and dev restart
  (the server HTML for `/settings` does contain the team card, and the console shows no
  error), which is the dev-streaming fault seen earlier with the wrong origin.
- One employment per account at approval S9, 2026-12-03: 0011 approved a registration
  with no target by creating a business and an owner membership without reading the
  account's existing memberships, so an invited staff member who had also filed a
  registration was approved as the owner of a second business — staff in one place,
  owner of another, which decision 0019 forbids. A rolled-back probe
  (`local/staff-roles/probe-approval-bypass.ts`) reproduced it before the change: the
  staff account ended with `staff` in Demo Cafe and `owner` in the new business.
  `0033_approval_one_employment.sql` makes `approve_signup_request` refuse an attach
  when the account belongs to a different business (`23505`, same sentence as the
  claim) and refuse a new business when the account is staff or viewer anywhere; an
  owner may still own several, and a member already attached to the target keeps their
  role. The same migration puts a transaction-scoped advisory lock on the account in
  both `approve_signup_request` and `claim_business_invite`, because the table's unique
  index is `(business_id, user_id)`: two concurrent grants for one account could both
  read “no membership”. The admin screen maps `23505` to its own sentence rather than
  the generic failure. Decision 0022 records it. The invite registration's
  “Check your email” panel now also says that an address with an existing account gets
  no new account and links straight to sign-in with the link as `next`, because
  Supabase answers an existing address with a user that has no identities and sends
  nothing.
- Join only through a link S10, 2026-12-04: the joiner's form left the owner's
  registration. `0034_invite_join_only.sql` expires every invite minted before the
  address lock that still names nobody, then asserts none is left claimable; the
  claim, the signed-in preview and the anonymous visitor now treat a link with no
  stored address as expired, so a row restored from an older dump is refused too.
  Joining has its own route, `/join/<token>`: the signed-out link page's **Create an
  account** button goes there, `/register?invite=…` redirects there, and `/register`
  is the owner's form alone — the invalid-link state no longer offers “Create an
  account without an invitation”, and the form has one shape. A signed-in visitor on
  `/join/…` is sent back to `/invite/…`, which is where the claim runs. The wait
  screen's “no registration” state explains that staff join through the owner's link;
  **Sign out and register** and its `signOutAndRegister` action are gone, and plain
  sign-out stays. An account with a `signup_requests` row under review cannot claim a
  link (`23505`), and an owner cannot mint for such an address, so the
  staff-plus-pending-owner pair `0033` refused at approval is refused at the join
  instead. Decision 0023 records it. **Gates:** `npm run check` 0, `npm run test` 333
  passed in 42 files, `npm run test:db` 214 passed in 21 files, `npm run build` exit 0,
  `npm run secrets:check` ok; `db:migrate` applied 1, 35 tracked. **Database:** the
  local database held one unbound link; after the migration 0 of its 3 links are both
  unbound and active. The join page, the redirect from `/register?invite=…` and the
  new wait-screen copy were not walked in a browser — a sign-up would spend the
  mailer allowance — so those are covered by tests and the build only.
- Invite path hardening, 2026-12-04 (`bf600f4`, `2e6df33`, `2b3ab24`, `66dbe45`,
  `fce8c07`, `a86bfbf`, `2f51c48`): four holes and three dead modules from reviewing
  the same path. Invite and join URLs are no longer indexable — a `robots.ts`
  disallows the token and auth routes, and the three invite pages set
  `robots: noindex` themselves — because a token in the path that reaches a crawler is
  a link anyone can open. The proxy excluded no `robots.txt`, so the policy was first
  answered with a redirect to `/sign-in`; it now joins the static exclusions and the
  dev server serves it with a 200. The headers `app-headers.ts` has always defined are
  now set by the proxy on every response it returns, redirects included: nothing
  imported the module before, so no page carried `X-Frame-Options`,
  `Referrer-Policy: no-referrer` or `nosniff`, and any page could be framed. The accept
  button no longer prints the claim's own sentence — it sends the reason to
  `/invite/failed` like the other two paths, so an owner of the business gets the copy
  that answers their case — and `InviteClaimResult` carries no message any more. With
  them went `lib/logs.ts` (no callers) and `INVITE_MAX_ACTIVE` (nothing read it; the
  limit lives in the database, whose refusal the panel hardcodes). **Gates:**
  `npm run check` 0; `npm run test` 341 passed in 42 files — the 16 proxy tests failed
  on the header change until their doubles gained a `Headers`, and two of them now
  assert the headers on a page and on a redirect; `npm run build` exit 0 with
  `robots.txt` in the output. A run of check, test and build chained in one command hit
  worker-startup timeouts on this machine (15 vitest workers, then a build worker exit
  `3221225794`) and was rerun one command at a time, where it passed; `npm run test:db` was not run (no SQL
  change). **Fetched, not just built:**
  `/robots.txt` 200 with the policy and no redirect, `/invite/failed` with all three
  headers and `name="robots" content="noindex, nofollow"`. Not verified: any deployed
  environment, and the `Host`-derived `emailRedirectTo` left open as a question.
- Invite refusal reasons, 2026-12-04: `/invite/failed` is a page of its own. It had
  been resolving to the invalid-token state of `/invite/<token>` — the literal `failed`
  parsed as a token — so every refused claim read “This link is not valid”, including
  a person stopped by their own account, who was then sent after a new link that would
  be refused the same way. The confirm route and the join action now pass the claim's
  reason: `email` (`28000`); `member` and `pending` (both `23505`, told apart by the
  caller's `signup_requests` row, which the claim checks before memberships);
  `expired` (`22023`, an expiry and a second use sharing one page because neither has
  a fix on the link); and the generic invalid link for a token that no longer exists.
  `?reason=` is parsed against a closed set in `invite-input.ts` and never printed; the
  mapping there is pure and unit-tested, with the one database read behind
  `claimFailureReason` in `lib/invites.ts`. The two account pages say the link is still
  unused, so the fix is finishing the conflict, not re-minting. `InviteNotice` takes
  the action it offers: a signed-in visitor — the claim runs after confirmation — gets
  their account instead of sign-in. Decision 0023 records it. **Gates:** `npm run
check` 0, `npm run test` 339 passed in 42 files, `npm run build` exit 0
  (`/invite/failed` in the route list), `npm run secrets:check` ok. No migration and
  no SQL change, so `npm run test:db` was not rerun. **HTTP on localhost:25000:**
  `?reason=pending|member|expired` each returned 200 with its own heading,
  `?reason=bogus` and the bare path returned the generic invalid link, and
  `/invite/<token>` and `/join/<token>` still render their own invalid states. A
  refused claim itself was not produced — a real sign-up spends the mailer allowance —
  so the routing from `/auth/confirm` rests on typecheck and the unit tests.
  **Walked in a browser (localhost:25000, signed-in session):** the four states render
  their own heading and body at 1000×640, the three account cases get “Go to your
  account”, and the shots are in `local/invite-failure/screenshots` (untracked). The
  expired body and the pending and member copy were shortened after that walk; the
  pending heading now says the registration is still under review.
  **Review of the same path (`9541350`, `0c62516`, `56b141b`):** three holes closed.
  `/join/<token>` passed the invite's address into a client component, so the raw
  address sat in the response the browser receives while the hint on screen showed it
  masked; masking moved to the server, and the walkthrough confirmed the response now
  carries one masked address and no raw one. The join form's “We sent a confirmation
  link” was untrue for an address that already has an account — exactly the person
  re-invited after a refused claim — and now reads conditionally. The address refusal
  offered “Go to your account”; the walkthrough showed why replacing that with a plain
  `/sign-in` link does not work, because a signed-in browser is redirected away from
  `/sign-in` and back to its account. That case now signs out first through the
  notice's own button, and the same walkthrough clicked it: `/sign-in` with the form,
  then back in as the demo owner. The four failure states and the join form were read
  in the preview browser; no refused claim was produced end to end, so `/auth/confirm`
  still rests on typecheck and the unit tests. The member copy was then rewritten on
  its own: the membership that refuses a join can be ownership of the person's own
  business, where “ask the owner of that business” has no other answer, and
  `remove_member` keeps at least one owner, so the case now names both — ask another
  owner, or pass the business on first — and its heading no longer says “works in”.
- Navigation, 2026-11-29 (`f74d0ee`): the rail is seven
  destinations, down from ten. Stocktake is a secondary action in the Inventory
  header and Reorder one in the Purchase orders header; both keep their URLs, and
  `app-nav.tsx` highlights the parent section through a new `also` list, so
  `/stocktake` marks Inventory active and `/reorder` marks Purchase orders.
  Activity keeps `/activity` but is now the sixth tab in the Reports row
  (`REPORT_VIEWS` and `ReportTabs`, so the tab row stays put when a change is
  followed into the log), and the rail marks Reports active on it; the
  dashboard's Recent activity block already linked there. The phone's More sheet
  drops from seven links to four. The unit test asserts the aliases and the
  shorter sheet.
- Component inventory, 2026-11-29: the audit's F1
  now has a Button primitive at `src/components/ui/button.tsx` — `Button`,
  `ButtonLink` (a route link with the pending cue, or a panel link) and
  `buttonClass` for anchors that are not links to this app, with
  `primary | secondary | ghost | danger` and `sm | md | lg`, plus a pending label
  that swaps "Save" for "Saving…". `md` (36 px) is the admin chrome; `lg`
  (40 px) is for a one-handed surface that sits beside 40 px fields, which is the
  scan screen. Migrated: every header action, the product, supplier, order and
  stock panels, the product, supplier, category, movement, stocktake, receiving
  and purchase-order forms, the filter bar, the category manager, Settings, both
  CSV import workbenches and the scanner. That removed the seven copy-pasted
  `BUTTON` constants, the workbenches' `PRIMARY`/`SECONDARY` and the header's own
  action classes; the hidden file input's `label` uses `buttonClass` so a file
  picker looks like the primary button beside it. The admin screens and the auth
  forms followed (`f72ffd3`): the queue's Filter and Clear, the approve,
  reject, attach and confirm controls, the admin sign-out and both auth submits,
  at `md` beside their `md` fields and `sm` where the old control was 30–32 px.
- Buttons in the shell and sheets, 2026-11-30 (8d53fef): thirteen raw
  `<button>`s stopped retyping the secondary and primary recipes — the shell's
  Sign out, the More and Filters sheets' Close, the phone Filters trigger and
  Apply filters, the order's Mark as ordered and Cancel order, the reorder
  group's submit, the error panel's and panel loader's retry, the panel notice's
  Close panel, the print button and both awaiting-approval sign-outs. Where a
  control wrote its own "Saving…"/"Marking…" ternary, it passes `pending` and
  `pendingLabel` instead. Four stay local by design: the More tab shares
  `tabClass` with its `<Link>` siblings, the two sheet scrims are an invisible
  hit area rather than a control, and the purchase-order line's × is icon-only.
- Fields, 2026-11-29 (`bc31651`): the first half of F2.
  `src/components/ui/field.tsx` holds `Input`, `Select`, `Textarea` and `Field`
  (label + control + hint), plus `fieldClass` for a field that brings its own
  behaviour and the shared `labelClass`/`hintClass` tokens. Sizes are `sm` 32,
  `md` 36 and `lg` 40 px; the touch rule in `globals.css` still floors every
  control at 44 px below 900 px, so a form is 36 px on a desktop and 44 px on a
  phone. Migrated: the product, supplier, movement, purchase-order, receiving,
  close-short, stocktake start and count, and category forms, the supplier-link
  and reorder quantity rows, all four filter bars and their search, the category
  rename row, the business switcher, the scan field and both import workbenches.
  That removed thirteen `INPUT`/`LABEL`/`SELECT` constants. The admin screens
  and both auth forms followed (`f72ffd3`) and removed the last two, so no form
  keeps its own: their fourteen controls — search boxes, the status and role
  selects, the rejection note — are `md` in the admin chrome and `lg` on the
  auth panel, where the old boxes were already 40 px. Because the repo has no
  class-merge utility, the base is `w-full` and a narrower field caps itself with
  `max-w-*`.
- Panel height, 2026-12-10: the wide-screen detail panel is capped to the room the
  screen has left, not to a fixed `calc(100dvh - 70px)`. The fixed cap still left
  the panel as tall as the rest of the viewport, so the page grew past the screen
  and showed a page scrollbar beside the panel's own — two bars, 30 px apart, on
  every list screen. `PanelGrid` now measures from its own top edge to the bottom
  of the screen (less the page's 20 px bottom padding), re-measures on resize and
  when the region above the grid changes height, and publishes the number as
  `--panel-max`; `DetailPanel` reads it with the old calc as the fallback, so a
  panel outside a grid is unchanged. Below 900px nothing moves: the sheet keeps
  its 86% cap. The panel keeps its own scroll, and its head and footer stay put.
- Dictation, 2026-12-10: `Input` and `Field` take a `dictation` prop, off by
  default. Which fields should offer a microphone is still open; two turn it on
  today, to see how it performs: the close-short reason and the reason on each line
  of the receive form (`<Input dictation>`). When the prop is on, `src/components/ui/dictation.tsx` renders a microphone to the right
  of the control, outside its border, in a 4 px gap; the control gives up that
  width, so a box that dictation can fill is narrower than one that cannot. The
  words are written at the caret through the input's own value setter plus an
  `input` event, so a controlled field sees a normal `onChange` and an uncontrolled
  one updates as if typed into. The spoken text respects `maxLength`. The button is
  a client component, so the thirty-odd fields that do not dictate ship no extra
  JavaScript and no extra wrapper. Both shapes place the button the same way, so
  the eye does not have to learn two rules: outside the box, to its right, level
  with its first line. A multi-line box gets nothing drawn over its scrollbar or
  its first line. Both fields that use it today are single-line reasons, so both
  spell `<Input dictation>`; `<Field dictation>` is the same button beside a
  multi-line box and no screen enables it yet.
  The types come from local declarations because `lib.dom` has no Web Speech API.
  While it listens the button keeps its 26 px, and the microphone becomes a stop
  mark in the same place and size, drawn in the accent colour. The mark holds for
  the whole session, so the button always says what a click will do. The listening
  sentence sits after the row that holds the control and the button, and the row and
  sentence share one column of their own: the message grows the page without moving
  the button, and the `gap` of the field or form that holds it never opens a second
  gap above the sentence.
- Checkboxes, 2026-11-30 (72bbd52): `src/components/ui/checkbox.tsx` holds
  `Checkbox` at `sm` 14, `md` 16 and `lg` 20 px, with `accent-accent` and the
  disabled opacity named once. The reorder group's row and select-all boxes,
  both filter bars and the options on each import workbench are on it. Only the
  reorder boxes had named the accent before, so the filters and the import
  options ticked in the browser's own blue, at 16 px and at its default size.
- Reorder pill, 2026-11-30 (96fab01): the group header's open-order pill is
  a `Badge` now — `neutral` when no order is open, `accent` for a draft and
  `warning` once it is with the supplier, which are the tones the order chips
  already used. It was the last status recipe outside the badge.
- Tables, 2026-11-30 (`edf6b5c`): the second half of F2.
  `src/components/ui/table.tsx` holds `Table`, `TableHead`, `Th`, `Td` and
  `TableRow`: one header band, one cell padding, and `numeric` for the
  right-aligned monospaced quantity and money cell that every list retyped.
  `size="sm"` is the 12 px review table. All thirteen hand-written tables moved
  onto it — products, inventory, suppliers, purchase orders and their lines
  panel, the dashboard's attention list, both stocktake tables and the count
  sheet, reorder, the three report tables with their valuation footer, both
  import workbenches (mapping and preview) and the list skeleton. Nine local
  `TH`/`TD` constant pairs are gone. Normalised by the move: the stocktake tables
  gained the header rule every other table had, the purchase-order lines panel
  gained the tinted header band, reorder went from 12.5 to 13 px, and the import
  preview tables share the list padding and centre their multi-line cells.
- Page headers, 2026-11-30 (102e944): every page title goes through
  `PageHeader`. It gained a `size` — `sm` is the 14 px title in an auth or
  approval panel, `md` the 15 px app screen and `lg` the 17 px admin chrome —
  and a `description` slot for the lead sentence some screens put under the
  title row instead of beside it. Migrated: the five admin screens, both auth
  panels, all five awaiting-approval states, the label sheet toolbar and
  `SectionPlaceholder`; the fourteen app screens were already on it. The two
  hand-written title recipes — the 14 px panel heading and the 17 px admin
  heading — are gone. Not on it: the centred 404, which is an error message
  outside the shell rather than a page header.
- Badges, 2026-11-30 (87a6b8e): one `Badge` in `ui/badge.tsx` draws the
  stock, order and registration chips and every active/archived marker. It takes
  a `tone` from the role tokens, a `variant` for the three roles — `pill` beside
  a row or a card, `decision` for an admin decision, `tag` for a marker inside a
  line of text — and `dot` for the dot-plus-word shape. `StatusChip`,
  `OrderStatusChip` and the admin `StatusChip` keep their names and status maps
  and are one line over the primitive. Not on it: the open-order pill in the
  reorder groups, which is a header summary rather than a record's state.
- Notices, 2026-11-30 (04d9521): one `Notice` in `ui/notice.tsx` draws the
  sixteen dashed empty and permission panels and the inline dashed note on the
  stocktake screen. It takes a `title`, the body as children and an `action`
  slot, so a screen still chooses its own `ButtonLink` variant and whether the
  button opens a panel, while the border, the padding, the copy column and the
  gap above the actions are one edit. `variant="inline"` is the same border
  without the panel, for the one muted sentence rather than a whole empty state.
  Normalised by the move: the admin overview's panel was 10 px shorter than the
  rest, the copy column was 46, 48 or 52 characters depending on the file and is
  now 48, and the empty-state calls to action stopped retyping a 36 px link
  class — they are `ButtonLink`s now.
- Stocktake empty state, 2026-11-30 (e82b24b): the one solid panel left on
  that screen, "No stocktakes yet", is a `Notice` too, so every empty state on a
  screen that uses a notice now shares one shape rather than a bordered box
  beside a dashed one.
- Last updated: 2026-11-26 (Slices H1 and H2 merged to `main` as `fca2d18` and
  deployed; product and supplier CSV import with deterministic mapping,
  header-row suggestion, preview, database functions and shared history. Review
  fixes `0023`–`0024` make a partial product update keep fields the file does not
  carry, and make the demo reset clear import history. Hosted migrations
  `0013`–`0024` were applied on 2026-11-26, 13 → 25 tracked. Supplier export and
  the round-trip remain unbuilt. Demo reset was removed from Settings on
  2026-11-26 and replaced by the guarded `db:seed:account` CLI)

## Phase checklist

### Phase 0: Repository discovery

- [x] Repository inspected
- [x] Existing conventions documented
- [x] Risks and assumptions listed (see `docs/plans/phase-0-assessment.md`)

### Phase 1: Product research

- [x] Public sources reviewed
- [x] Research log completed
- [x] Requirements prioritised
- [x] Navigation and journeys proposed
- [x] Gate A approved

### Phase 2: Design exploration

- [x] Direction A interactive prototype
- [x] Direction B interactive prototype
- [x] Direction C interactive prototype
- [x] Comparison and recommendation
- [x] Gate B approved

### Phase 3: Architecture

- [x] Architecture reviewed
- [x] Schema reviewed
- [x] RLS plan reviewed
- [x] Stock transaction design reviewed
- [x] Gate C approved

### Phase 4: Infrastructure

- [x] GitHub setup (repository and CI)
- [x] Migrations, seed and CI migration gate (local Postgres only)
- [x] Database integration tests in CI (tenant isolation, ledger writes)
- [x] Supabase project setup (Free, Sydney; four migrations applied; `app_user` created)
- [x] Auth configured (Supabase Auth via `@supabase/ssr`; one account linked to
      local demo data)
- [ ] Storage configured (bucket created; tenant policy pending)
- [x] Vercel configured (deployed at `https://inventory-stage.vercel.app`; env vars imported, not yet read by app code)
- [x] Gate D approved

### Phase 5: Implementation

- [x] App shell and navigation (local only, uncommitted pending review)
- [x] Business selector (local only; cookie-based, pre-authentication)
- [x] Authentication (built and linked; one manual browser sign-in pending)
- [x] Products and categories (committed `c765db0`; walked through in a browser)
- [x] Suppliers (committed `cd8361d`; walked through in a browser)
- [x] Stock ledger (committed `872555d`; `private.record_stock_movement`)
- [x] Inventory screens (committed `872555d`; walked through in a browser)
- [x] Purchase orders (committed `5691948`; drafts, ordering, cancelling)
- [x] Partial receiving (committed `5691948`; `private.receive_purchase_order`)
- [x] Dashboard (committed `0291bad`; live figures, needs attention, movements)
- [x] Reports (committed `d2d0149`; stock, low stock, movements, order status, valuation)
- [x] CSV export (committed `d2d0149`; every report, filters respected)
- [x] Product CSV import (Slice H1, `feat/csv-import`; products only)
- [x] Supplier CSV import (Slice H2, `feat/csv-import`; `private.import_suppliers`)
- [ ] Supplier export and the import/export round-trip (Slice H2)
- [ ] Image upload
- [x] Barcode and QR scanning (Slice G, `feat/barcode-qr`; built and walked in a
      browser, Android camera path not tested on a device)
- [x] Seed and reset (committed `906a7c2`; `private.reset_demo_business` is kept;
      the Settings panel was removed on 2026-11-26 and seeding now uses
      `npm run db:seed:account`)

### Phase 6: Validation

- [x] Core journeys tested (2026-11-22: product, supplier, stock movement and
      purchase order; D1–D3 found, all fixed)
- [x] Partial receiving tested (2026-11-22: two deliveries on PO-0003)
- [x] Duplicate receiving prevented (2026-11-22: repeat submit and a stale
      second-tab form both refused)
- [x] Tenant isolation verified (2026-11-22: business switch both ways and
      foreign product, supplier and order ids refused)
- [x] Responsive layouts checked (390 / 768 / 1280, 2026-11-22)
- [x] Empty/loading/error states checked (2026-11-22: list and report empty
      states, the route skeleton and both error paths; D4 and D5 fixed)
- [x] Deployment verified (2026-11-22: redirect allowlist confirmed, `main`
      deployed, stage sign-in returned the seeded baseline figures)
- [x] Demo walkthrough ready (approved 2026-11-22; demo will be hosted, not local-only)

## Current blockers

- Phase 6 continues. The four core journeys were walked in the browser on
  2026-11-22, including partial receiving and a duplicate receive, which found
  three defects. D1 (product and supplier forms lost what was typed when the
  server rejected a save) is fixed in `0ef1b41`; D2 (the movement select showed
  "Stock in" after a rejected adjustment) is fixed in `b368be9`; D3 (a stale
  "saved" notice during archive/restore) is fixed in `1219908`. Tenant isolation
  was walked on 2026-11-22 with no defect found. Empty, loading and error states
  were walked on 2026-11-22, which found D4 (unknown routes showed Next's default
  unstyled 404, outside the shell; fixed with `src/app/not-found.tsx`) and D5 (a
  database outage fails in the layout query, above `error.tsx`, so the app's error
  panel is replaced by Next's generic error page; fixed with `src/app/error.tsx`).
  The demo walkthrough is approved and deployment was verified on 2026-11-22
  (demo is hosted, not local-only). Business
  switching is demoable without SQL: `db:link-user` now links the account to both
  demo businesses by default.
- Verification note, not a page defect: when the automated preview tab is
  hidden (`document.visibilityState` is `hidden`), React defers the streamed
  Suspense reveal to `requestAnimationFrame`, which a hidden tab pauses. The
  response, the HTML and the data are complete (they were re-fetched and
  compared); focusing the tab and reloading, or flushing the queued reveal,
  shows the page. Both `next dev` and `next start` behaved the same way.
- No Phase 6 blocker remains: deployment is verified (2026-11-22) and the hosted
  data path is `db:seed:hosted`.
- Local environment note: wiping and recreating schema `public` no longer needs
  a hand-run grant. `0007_public_schema_usage.sql` grants `USAGE` to
  `authenticated`, so a replay of the committed migrations restores it
  (see `docs/known-limitations.md`). Hosted Supabase recorded `0007` on
  2026-11-22 (applied 1, 8 tracked); its `public` ACL already granted
  `authenticated` USAGE, so only the migration record changed there.

## Recently completed

Add date, task, verification method, and result.

- **2026-12-10 — the desktop detail panel stays pinned, and a long panel scrolls
  inside itself** (branch `sticky-detail-panels`). The four list screens' panel was
  `position: sticky`, but a panel taller than the screen scrolled its own head out
  of the top, and a short one pinned at 12px, under the 46px app header — so in the
  two cases an operator meets most, it did not read as pinned. The column now pins
  at `top-[58px]` (46px header plus a 12px gap) and its height is capped at
  `calc(100dvh - 70px)`, with its own scroll; `PanelFrame` keeps the head and the
  footer still and scrolls the details between them from 900px up as well, instead
  of switching to a plain block. The order form panel, which is not a `PanelFrame`,
  scrolls in the column itself. The base position is now `max-[899px]:fixed`
  instead of `fixed` plus `min-[900px]:static`, so the column has one position at
  900px and above. Measured in Chromium 1280×800 with the built stylesheet on a
  copy of the panel's markup (the dev server was not up this session, so this is
  not a walk of the running app): with a 900px panel body the column is 730px tall
  and its top stays at 58 after scrolling (it was −212 before), the body scrolls
  262px with the footer held at 740–780, and at the end of the page it settles at
  50 rather than pushing past the list; with a 300px body the panel is 392px and
  stays at 58. At 390×844 the sheet is still `fixed` at 118–844 (86vh). Gates:
  `npm run check` 0, `npm run test` 423 passed in 59 files, `npm run build` 0,
  `npm run secrets:check` ok. Not done: a walk of the four screens with a seeded
  database, and a real-device run.

- **2026-12-09 — receipt lines read as ordered, before, received, total, due**
  (branch `feature/po-receipts-attachments`, commits `ec13671`, `0afdbdd`,
  `d7a9e4d`). A second delivery printed only its own quantities, so a line that had
  already taken 15 of 24 read as short. Each line now prints Ordered, Before (what
  earlier receipts on the same order line took), Received, the running Total and Due
  (ordered minus everything received, floored at zero, a dash when nothing is
  outstanding), with the earlier receipt numbers under the item name.
  `earlierNumbers` became `earlierReceipts` (id plus number) so each number is a link
  to its receipt page; the link takes the accent colour and an underline on screen,
  and a print rule returns it to plain text so the paper is unchanged. The phone
  padding rule for links inside table cells (`@media (max-width: 899px)`) also
  matched the print page, because an A4 page is 794px wide, so each number printed as
  a 38px box with an empty line above and below it; the receipt's document links are
  excluded from that rule now. Verified: `npm run check` 0, `npm run test` 423 passed
  in 59 files, `npm run build` 0, `npm run secrets:check` ok. In a browser on PO-0014's
  three deliveries (RCPT-0022/0023/0024, cups 7/8/9 of 24): the first prints Before
  `—` and Due 17, the second prints `Earlier: RCPT-0022` with Before 7, Total 15, Due
  9, the third prints `Earlier: RCPT-0022, RCPT-0023` with Before 15, Total 24, Due
  `—`; the numbers open RCPT-0022 and RCPT-0023. A Chromium A4 PDF of RCPT-0024 reads
  its item cell as three lines (name, unit, `Earlier: RCPT-0022, RCPT-0023`) with no
  blank line between them. Not walked: a physical printer, another browser's PDF
  export, and a phone-width view of the sheet.

- **2026-12-08 — PO photos: one scope per photo, printed once** (branch
  `feature/po-receipts-attachments`, uncommitted). RCPT-0009 printed its two photos
  twice and RCPT-0010 printed the same two three times, once per delivered line,
  because a photo belonged to the order and every line cited every photo. The
  sentence `Every photo on the order goes on the receipt.` described that coupling
  from a form that no longer owned the photos, so it read as disconnected. Photos
  now have one scope: the order line they were taken for (`purchase_order_line_id`)
  or, with no line, the delivery as a whole. The order-wide `Photos` gallery is
  deleted; the receiving form is the only place photos are added, with a strip under
  each line (`This line's photos — n of 2`) and one strip after all the lines
  (`Delivery photos — n of 3 — Printed once, after the lines.`). The receipt prints
  a block per line, then one Delivery block, so a photo appears exactly once.
  Migration `0044_line_and_delivery_photos` adds the scope column, the
  `purchase_receipt_photos` table (cited by the receipt, RESTRICT on the attachment),
  and a `private.receive_purchase_order` that takes the delivery's photos as a sixth
  argument, refuses a photo scoped to another line, a fourth delivery photo or an
  already-cited photo, and records both kinds in the receipt's transaction. Legacy
  order-scope citations are folded into each receipt's delivery photos and their
  duplicated per-line rows removed, so the two reported receipts were corrected
  rather than re-recorded. Verified: `npm run check` 0 (after Prettier),
  `npm run test` 423 passed in 59 files, `npm run test:db` 263 passed in 26 files,
  `npm run build` 0, `npm run secrets:check` ok; focused suites `receive-form` and
  `receipt-sheet` 16/16 and `receipt-documents`/`order-photos`/`receipt-evidence`
  33/33 after formatting. In the browser (headless Chromium, fresh `next dev`):
  RCPT-0010 renders 2 figures from 2 distinct sources under one Delivery block (was
  6 figures), and the PO-0004 receive form renders 3 pickers, `0 of 2` on each line,
  `1 of 3` for the delivery and no gallery link or old sentence. Not walked: a full
  receive carrying line photos end to end — the per-line appendix block is covered by
  `tests/unit/receipt-sheet.test.ts` and the storage by the database tests, not by
  submitting one in the browser.

- **2026-12-08 — PO photos: one photo section, one picker** (branch
  `feature/po-receipts-attachments`, uncommitted). The order panel showed the same
  six photos twice on one scroll: a `Photos` gallery with `Add photo` and "No photos
  yet. Add what arrived, up to six.", then `Photos of what arrived` inside Receive a
  delivery with its own `+ Photo`, its own count, its own empty state, a second set
  of remove badges, and its own `useState` copy of the list that had to be
  reconciled by `router.refresh()`. Real inventory apps keep one collection with one
  upload affordance and a read-mostly record view — ServiceTitan photographs the PO
  at _Mark as Arrived_, CartonCloud adds Documents at receipt on mobile and at any
  status on the web, Logiwa photographs a damaged line under its report, First
  Resonance puts Attachments below the PO's lines — and none of them presents the
  same list as two headings with two empty states. So the receiving form keeps no
  picker: one line reads `Photos (2 of 6) — Every photo on the order goes on the
receipt.` and links to `#order-photos` on the gallery, which is now the only place
  a photo is added or removed. The receipt sentence moved out of the quantity
  paragraph onto that line, and the gallery's empty state is now "No photos yet — up
  to six per order." `recordReceipt`, `receiptSchema` and the hidden
  `photos-{lineId}` fields are untouched; the form writes them from its `photos`
  prop. `ReceiveForm` lost its photo state, its uploader, its remove handler, its
  photo error and its `router.refresh()`. Verified:
  `tests/unit/receive-form.test.ts` (4 cases: a refused delivery keeps the typed
  split; every photo posts with every line and nothing is tickable; the form has no
  file input and only its submit button, with one link naming the count and the
  receipt rule; the count still reads at zero). Not walked in a browser: the
  anchor's scroll position inside the panel and the line's wrapping on a narrow
  screen were not seen.

- **2026-12-06 — signed-in pages looped back to `/sign-in`** (found printing S2 in a
  browser; `src/lib/verified-session.ts`). The proxy verified the session and
  forwarded it in `x-verified-user-id`, but the render path parsed that id with
  `z.uuid()`, which rejects the demo fixture ids (`aaaaaaaa-…`) because they carry
  no RFC 4122 version bits. Every request from a demo account therefore rendered as
  signed out: `/` redirected to `/sign-in`, the proxy redirected `/sign-in` back to
  `/`, and the browser stopped with `ERR_TOO_MANY_REDIRECTS`. Measured with a real
  session cookie and `redirect: "manual"`: `/`, `/purchase-orders` and
  `/receipts/[id]` answered 307 to `/sign-in` on every attempt before the change and
  200 after it. The id check is now a UUID shape check — the same relaxation
  `db/seed-auth.ts` already documents for these fixture ids — and it still has to be
  present and shaped like a UUID, so a request without the proxy's header still
  fails closed. A hosted account with a versioned id was never affected, which is
  why shipped flows and the existing unit tests passed. `tests/unit/verified-
session.test.ts` gained a case for the fixture id. Not done: no test drives a real
  token through the proxy into a page (that needs a running server), so the
  end-to-end proof is the browser measurement above.

- **2026-12-06 — PO receipts S6 fix: the preview shows the stored letterhead**
  (branch `feature/po-receipts-attachments`, uncommitted; S6 itself is `6ba4366`).
  Two divergences between the settings preview and the paper are gone. The save
  actions returned only `{ ok }`, so the controlled fields kept what was typed — an
  ABN without its grouping, an address with surrounding whitespace — while
  `getReceiptDocument` printed the stored digits; and the sheet printed
  `ABN 51824753556` where the preview printed the typed shape. Both actions now
  return the values the database stored (`saved` / `options`) and the cards apply
  them during render, guarded by the exact result that was already applied (React's
  adjust-state-on-prop-change pattern, not an effect, which would flash the typed
  value for one frame and is refused by `react-hooks/set-state-in-effect`). A refused
  save still keeps what was typed. `src/lib/format-abn.ts` groups the eleven stored
  digits once and is called by both the sheet and the preview, so the two cannot
  choose different shapes.

  The three print options are now switch buttons with hidden fields. A controlled
  checkbox could not be trusted across a save: React resets the form after a server
  action, and a checkbox whose `checked` prop did not change across that reset kept
  its mount-time DOM value while the state (and the preview) said otherwise. A
  switch reads its state every render and the hidden field posts the same `"on"` the
  action already parsed.

  Verified: `tests/unit/document-settings.test.ts` 6 (two new: the fields and
  preview show trimmed/lowercase/grouped values after a branding save; the footer and
  the toggles show the stored options after a receipt-options save) and
  `tests/unit/receipt-sheet.test.ts` 7 (one new: the paper prints
  `ABN 51 824 753 556` from the stored digits). A real file was then uploaded and
  printed against local Supabase and the dev server
  (`local/logo-print-check.mjs`, local only, 17/17): a generated 480×160 PNG uploaded
  through the picker, served by a signed URL from the private bucket, replaced the
  wordmark on the receipt, occupied 113.3×37.8 px in print media (37.8 px = 10 mm),
  and the A4 PDF (114 KB) embeds it as an image. The paper's letterhead text equalled
  the preview's character for character. The fixture receipt, its line, the settings
  row this check created and the uploaded branding object were all removed
  afterwards, with per-table counts back at `{receipts: 0, lines: 0, settings: 0}`;
  `local/settings-check.mjs` re-ran 9/9 after the switch change. Gates: `npm run
check` 0, `npm run test` 414 passed in 58 files, `npm run test:db` 258 in 26,
  `npm run build` 0, `secrets:check ok`.

  The options themselves were then walked end to end
  (`local/options-print-check.mjs`, local only, 25/25): all three switches turned
  off, a footer saved with surrounding whitespace, a full reload of `/settings`
  showing them off and the footer trimmed from the stored row, the preview saying
  amounts are hidden and the appendix is not printed, and a printed receipt with no
  money columns, no totals block, no signature lines, no appendix and the footer —
  in screen and print media, with a 93 KB PDF written. The fixture receipt, its line
  and the settings row were removed afterwards and the counts were back at
  `{receipts: 0, lines: 0, settings: 0}`.

  Not done: the checks prove Chromium's print pipeline and the PDF bytes, not a
  physical printer; the logo is a generated geometric mark rather than a customer
  file, and the printed receipts carried no photo appendix.

- **2026-12-06 — PO receipts S6: branding and receipt settings** (branch
  `feature/po-receipts-attachments`). Settings gains the two document cards R6 asks
  for, split because the logo is the business mark rather than a receipt asset:
  **Branding** holds the logo and the letterhead (address, ABN, contact email), and
  **Receipts** holds the footer note and the three print options
  (`receipt_show_amounts`, `receipt_include_evidence`, `receipt_show_signatures`).
  Migration `0043` (44 tracked) adds `receipt_include_evidence` — the toggle 0041
  deliberately left out until a sheet could print an appendix — and owner-only
  storage policies for `{business_id}/branding/logo-{uuid}.{png|webp}` in the
  existing private bucket. The logo upload follows S4's flow (downscale in the
  browser to a 640 px edge and under 300 KB, signed upload URL, read the object back
  before the row points at it), keeps PNG/WebP and transparency, and removes the
  object it replaced only after the row moves; removing the logo clears the path and
  the receipt falls back to the wordmark in a fixed-height block, so the sheet does
  not shift.

  A live letterhead preview sits beside the cards and reuses the sheet's own markup,
  so typing an address, changing the footer or turning an option off is visible
  before saving. Each card saves through its own action and writes only the columns
  it owns; both text actions and all three logo actions require the owner and return
  a sentence for anyone else. `getReceiptDocument` carries `showEvidence`, the receipt
  route signs the logo path together with the appendix photos (and signs no evidence
  the options hide), and the sheet prints the logo in place of the wordmark.

  Verified: `npm run db:migrate` applied 1 migration, 44 tracked; the new
  `tests/db/document-settings.test.ts` 5/5 — defaults with no row, letterhead and
  options round-tripping without erasing each other, a logo path replaced and cleared
  with the previous path returned, a foreign-business logo refused with `23514`, and
  staff writes refused while the owner's values stay readable and the appendix
  default is true. `tests/unit/branding-input.test.ts` 13, `branding-limits.test.ts`
  4, `document-settings.test.ts` 4 (jsdom: typing fills the preview, a toggle removes
  the preview's signature lines, a refused save keeps the typed address, a
  non-owner has no form) and `receipt-sheet.test.ts` 6 (wordmark fallback, signed
  logo replacing it, a stored-but-unsigned logo falling back, appendix and signature
  lines on and off). The branding storage policy was exercised against local Supabase
  (`local/branding-storage-check.mjs`, local only, 9/9): an owner upload into the
  branding folder, a signed URL serving it as `200 image/png`, a JPEG path and a
  fixed `logo.png` both refused by the policy, and the object removed and gone. The
  screen was rendered signed in against the dev server
  (`local/settings-check.mjs`, local only, 9/9): 200, both cards and the preview, the
  wordmark slot, the preview following typed text, the appendix note and signature
  lines following their toggles, no console or request errors. Gates: `npm run check`
  0 (lint, tsc, prettier), `npm run test` 411 passed in 58 files, `npm run test:db`
  258 in 26, `npm run build` 0 with `/settings` in the route list,
  `secrets:check ok`.

  Not done: the logo canvas downscale and the upload buttons were not exercised with
  a real file through the UI — the contracts on either side of the canvas and the
  storage policy are tested, not the canvas loop — and no receipt has been printed
  with an uploaded logo, so the 10 mm mark on paper is unobserved. The screen was
  walked as the owner only; the staff and viewer read-only cards are covered by the
  unit test, not a browser. Nothing applied to hosted.

- **2026-12-06 — PO receipts S5: per-line photo evidence during receiving**
  (branch `feature/po-receipts-attachments`). Each line of the receiving form now
  carries a photo strip (R5): the order's existing photos are chips to toggle, and
  “+ Photo” downscales and uploads another to the same order through S4's route and
  selects it for that line at once. The choice posts as repeated `photos-{lineId}`
  fields, so a photo travels with the line's quantities and nowhere else; the
  schema takes at most six ids per line and refuses anything that is not an id
  shape, while the receiving function remains the authority on whether a photo is
  actually on this order. `receiveDelivery` builds the evidence map and passes it
  to `private.receive_purchase_order` as `p_evidence`; nothing else writes the
  join table.

  The receipt sheet gains the photo appendix (R2, R5): one page of its own, two
  photos to a row, each captioned with the product it proves and the damaged or
  rejected quantity, or “Accepted in full” when the line arrived clean. It prints
  the photos this receipt's lines cite, not the order's gallery, so one delivery
  photo cited by two deliveries appears in both documents while the object stays
  one. `getReceiptDocument` reads the citations and the page signs the URLs per
  request; a storage that cannot answer prints “Photo unavailable” rather than an
  empty figure. The shared upload flow moved to
  `src/components/purchase-orders/upload-order-photo.ts`, so the gallery and the
  receiving form cannot drift apart.

  Verified: `tests/unit/purchase-order-input.test.ts` (23 cases, three new: photos
  default to none, a non-id is refused, seven ids are refused) and
  `tests/unit/receive-form.test.ts` (2 cases, one new: pressing a photo chip adds a
  `photos-line-1` field and pressing it again removes it).
  `tests/db/receipt-evidence.test.ts` (3 cases against real Postgres): receiving
  through `receiveDelivery` links both chosen photos to the receipt's own line and
  the document reads them back in the order they were added; a photo from another
  order is refused with “attachment not on this order” and records no second
  receipt; a staff member cites an existing photo on another order and the
  document carries the evidence with no money columns.

  Not done: the picking, the upload and the printed appendix were not walked in a
  browser, so the chip row, the new-photo flow inside it and the appendix layout on
  paper are unobserved; the query, the join and the refusal are what the database
  test proves. Photos are chosen per line only — there is no “apply to all lines”
  shortcut, no caption editor, and no settings toggle for printing the appendix
  (it prints whenever a cited photo exists; the toggle belongs to S6's Receipts
  card). Committed on this branch.

- **2026-12-07 — PO receipts: the delivery's photos go on the receipt, and one
  round icon removes them** (branch `feature/po-receipts-attachments`). Choosing
  photos per line was a second decision on top of the one the operator had already
  made by uploading the file: every upload arrived ticked, “Photo 1”/“Photo 2”
  invented a name for a picture that has none, and a press on the tile took the
  tick off again. The form now shows the order's photos once above the lines, at
  70 px, and writes the same hidden `photos-{lineId}` fields the
  action already read, so every delivered line cites all of them and a line left at
  zero still cites nothing; there is nothing to select, and the header counts
  “n of 6”. The remove control in both the form and the gallery is one round 20 px
  SVG icon with a hairline border, hanging half outside the thumbnail's top-right
  corner so it covers as little of the picture as the target allows, replacing the
  “×” badge that grew into “Remove?” and the gallery's underlined “Remove” word,
  and it asks through
  `window.confirm` before deleting — the native prompt is the only confirmation
  the application has. A captioned photo shows its caption, an uncaptioned one
  shows nothing, and a cited photo still reads “Used by RCPT-0007” with no
  control. Verified: `tests/unit/receive-form.test.ts` (6 cases: both lines carry
  every photo with no checkbox, “Photo 1” is not rendered, an accepted prompt
  removes the photo from both lines and refreshes, a cancelled prompt keeps it, a
  cited photo has no control, a refused removal keeps the photo and prints the
  reason). The badge keeps its circle through `.photo-remove` in `globals.css`:
  the app's control shape (30 px floor and 8 px corner from 900 px, 44 px below)
  is written for form controls and would have stretched a 20 px badge into a
  lozenge. Not walked in a browser: the tile sizes, the badge over a photo and the
  prompt itself were not seen.

- **2026-12-07 — PO receipts: line photos open full size and are ticked, not
  pressed** (branch `feature/po-receipts-attachments`). The receiving form offered
  the order's photos as 32 px chips whose only gesture was a click that chose the
  photo: nothing said what a press did, and a 32 px thumbnail cannot be read. Each
  line now shows them as 64 px tiles with the name underneath, and the two gestures
  are separate and named: the image is a link that opens the photo full size in a
  new window, and the checkbox beside the name ticks it as evidence for that line,
  with the count reading “n ticked”. The checkbox is the `photos-{lineId}` field
  itself, so unticking submits nothing and the hidden fields are gone. The remove
  badge still sits on an uncited photo's corner, and a cited one reads “Used by
  RCPT-0007”. The gallery above uses two wider columns, states that a click opens
  the photo, and its 64 px thumbnails are now 96 px. Verified:
  `tests/unit/receive-form.test.ts` (5 cases; the photo cases now tick and untick
  checkboxes, and removal still clears both lines). Not walked in a browser.

- **2026-12-07 — PO receipts: a mistaken photo is removable from the receiving
  form** (branch `feature/po-receipts-attachments`). An upload is a row on the
  order as soon as it finishes, so a file picked by mistake in the receiving form
  could only be deleted from the gallery above it. Each chip in the form now
  carries a remove control: one press asks, the second deletes, and because a photo
  belongs to the order rather than the line, it leaves every line's chosen set as
  well as the strip. A cited photo still reads “Used by RCPT-0007” and offers no
  control, and the server refuses the same removal; the form shows that refusal in
  its photo message. The gallery now re-reads the server's list when it arrives, so
  a photo removed from the form disappears above it too. Verified:
  `tests/unit/receive-form.test.ts` (5 cases, three new: a photo chosen on two
  lines leaves both hidden `photos-{lineId}` fields after one confirmation and the
  panel refreshes, a cited photo offers no control, and a refused removal keeps the
  photo and shows the reason). Not walked in a browser.

- **2026-12-06 — PO receipts S4: the purchase order photo gallery** (branch
  `feature/po-receipts-attachments`). Migration `0042_purchase_order_photo_storage.sql`
  creates the private `attachments` bucket — 300 KiB, JPEG/PNG/WebP — and its three
  `storage.objects` policies: members read, owner and staff insert, owner and staff
  delete, with the delete policy itself refusing a path a receipt cites (R10). The
  migration is hand-written rather than generated, because the bucket and its
  policies are Supabase storage rather than Drizzle tables; only its journal entry
  was added, so the schema the Drizzle snapshots describe is unchanged.

  The order panel gains a Photos section (R4, R11). A picked file is decoded with
  `createImageBitmap` (EXIF orientation applied), drawn on a white matte and
  re-encoded as JPEG, stepping quality 0.8 → 0.4 and then the longest edge
  1600 → 1040 px until the blob is at or under 300 KiB; the bytes are new, so EXIF
  and GPS are gone. The browser then asks the server for a path and a short-lived
  signed upload URL, PUTs the blob and reports back. `confirmPhotoUpload` re-checks
  the MIME type, both dimensions and the byte count, verifies the stored object and
  its size through the Storage API before any row exists, and signs the preview so
  it appears without a reload. The bucket's own limits refuse an oversized or
  wrong-typed object even when the browser skips its downscale. Previews are plain
  `<img>` elements with explicit width and height over short-lived signed URLs, so
  no photo passes through Vercel's image optimiser.

  Removal deletes the row first, which is what makes the evidence foreign key the
  authority: a cited photo comes back as “Used by RCPT-0007” and keeps its place,
  and the object is removed only after its row is gone. A staff member can remove
  only the photos they added, through the table's delete policy. The order list now
  reads `photoCount` from one lateral count per order and shows it as a Photos
  column, and as a card figure on phones (R4).

  Verified: `tests/unit/photo-input.test.ts` (10 cases — the sizing maths including
  a hairline image, the path shape and its refusals, the MIME/extension agreement,
  and the three request schemas) and `tests/db/order-photos.test.ts` (9 cases
  against real Postgres — listing in created order with `citedBy: ["RCPT-0007"]`,
  the count of 2, the refusal naming the receipt, the raw `delete` refused with
  `23503`, a staff member refused on a colleague's photo, another business seeing
  nothing, a foreign-business path refused with `23514`, and an uncited photo
  removed with its path returned). `npm run db:migrate` applied 1 migration, 43
  tracked.

  The bucket and its policies were exercised against local Supabase
  (`local/photo-storage-check.mjs`, local only, 9/9): the demo owner signs in,
  uploads an object into a real order's folder, a signed read URL serves it back as
  `200 image/jpeg`, a 400 KB object is refused by the bucket, and an uncited object
  can be removed and is gone afterwards.

  Not done: the downscale is browser code and was not exercised in a browser, so
  the 1600 px / 300 KiB result and the gallery's buttons are not yet observed — the
  contract on either side of the canvas is tested, not the canvas loop itself, and
  the panel's Photos section was not clicked through. Captions are stored but not
  editable, photos are not reordered, and the six-photo cap is enforced by the
  route's count rather than by a test that fills an order. Committed on this
  branch.

- **2026-12-06 — PO receipts S3: the receipts list** (branch
  `feature/po-receipts-attachments`, committed as `5fa69da`). `/receipts` lists every receipt
  newest first (R3): number, purchase order, supplier, received date and receiver,
  line count, the damaged and rejected quantities, the cited photo count and, for an
  owner only, the accepted value. Search covers the receipt number, the order number
  and the supplier at once; a supplier filter and a received-date range sit beside it
  (D7), with no bulk actions and no export. The damage, value and photo counts come
  from two laterals over the receipt's own lines rather than from the join, so a
  two-line receipt counts two lines and a photo cited by one line counts once. Money
  is omitted in the query for staff and viewers (R7) exactly as on the document, so
  the list and the sheet agree about what the reader may see. `src/lib/receipt-input.ts`
  turns the URL into the three optional filters — a real calendar date, a
  uuid-shaped supplier, and a backwards range turned around rather than emptied — and
  has its own unit test, because a hand-edited link is an input too.

  The rail does not gain a tenth destination: `/receipts` sits in Purchase orders'
  `also` list, because a receipt is the paper an order produces. Entry links do:
  the purchase orders header gains a Receipts button for every role, and each
  delivery in the order panel's Deliveries group now leads with its number, linked
  to the document (`PurchaseReceipt.number`, read from `receipt_number` in the same
  query). The list caps at the 100 most recent receipts and says so.

  Verified against real data: `tests/db/receipts-list.test.ts` (9 cases) reads three
  committed receipts through `listReceipts`/`getReceiptsPage` as the application role
  — exact counts and `16.50` accepted value for a two-line receipt, one photo from
  one evidence row, search by receipt number, order number and supplier plus a prefix,
  a supplier filter, a date range whose last day is counted whole, newest first, no
  money at all for staff and viewer reads, another business's receipt absent, and the
  filter offering only suppliers who have one. `npm run check` 0, `npm run test` 370
  passed in 53 files, `npm run test:db` 241 in 23, `npm run build` 0 with `/receipts`
  in the route list, `secrets:check ok`.

  Rendered signed-in against the dev server (`local/receipts-list-check.mjs`, local
  only): `/receipts` answered 200 with the Receipts heading, the search field and the
  empty state, because the demo business has no receipts left after the S2 print
  fixture was cleaned up; `/purchase-orders` showed the new Receipts link in its
  header. So the route, its query and the entry link are proven to render — but not
  a populated table, a supplier filter or a date range in a browser: those are
  covered by the database test above and were not clicked through. The one console
  error on every page is a 404 for `/favicon.ico`, which the app has never had.

  Not done: the date range compares against the database's timezone while the row
  prints the browser's, so a receipt received within a few hours of midnight can fall
  on the next day in the list while still being inside the range — there is no
  business timezone setting to settle that yet. The phone cards and the filter sheet
  are the shared components the other lists use, unchanged. Nothing committed.

- **2026-12-06 — PO receipts S2: the receipt document and its print stylesheet**
  (branch `feature/po-receipts-attachments`, uncommitted; `cd7c118` carries S1).
  `/receipts/[id]` renders one receipt as the A4 sheet (R2): wordmark or letterhead,
  supplier, purchase order and dates, delivered-by and received-by, the line table
  with ordered / received / accepted / damaged / rejected, unit cost and accepted
  value for an owner, the written-off total, a section per line that came in damaged
  or rejected with its reason, and signature lines. `src/lib/receipts.ts` reads it
  from the receipt, its order, the supplier and `business_document_settings`, with
  the defaults coalesced so a business without a settings row still prints. Money is
  omitted in the query for anyone but an owner (R7) and can then be hidden for the
  owner's own copy by `receipt_show_amounts`; the staff sheet is a complete document
  with quantity columns and no money columns. The receiver's name comes from the
  existing `private.business_members_list` lateral, so nothing reads `auth.users`
  directly and an account that has left the team prints no name rather than a blank.
  Print rules are explicit (R12) rather than inherited: a named `@page receipt` gives
  A4 with 12 mm margins, the sheet drops its screen border, shadow and padding, the
  toolbar and hint are hidden, the table stops scrolling and the letterhead, parties,
  totals, signatures and discrepancies are kept off a page break. Printing is
  `window.print()` in a small client button: no server renderer and no stored PDF.
  `formatDay`/`formatMoment` moved to `src/lib/format-dates.ts` so the panel and the
  document read one date one way.

  Verified: a rolled-back data check (`local/check-receipt-document.ts`, local only)
  against the real schema received a delivery with 7.5 accepted / 2.5 damaged at
  $4.50, and read back `RCPT-0001`, delivered-by, "Amina Haddad" as receiver, $33.75
  accepted against $11.25 written off, the reason, the letterhead defaults, an
  unknown id returning null, and the same receipt with no money at all when read as
  staff — then rolled the whole thing back, so demo data is untouched. `npm run
check` 0, `npm run test` 367 passed in 52 files, `npm run test:db` 232 in 22,
  `npm run build` 0 with `/receipts/[id]` in the route list, `secrets:check ok`.

  The paper was then compared with the preview for real (`local/print-check.mjs`,
  `local/print-measure.mjs`, local only). `local/print-fixture.ts` built three
  receipts — 6, 14 and 40 lines, one of them a part delivery with damage and a
  rejection — and the route was rendered by Playwright at A4 width and printed to
  PDF through Chromium, then read back twice: from the PDF's own text matrices and
  from the rendered page's pixels. Both readings agree. The page is 209.9 × 297 mm
  with 12 mm margins on all four sides; the 6- and 14-line receipts print on one
  page and the 40-line one on three, with the table's head repeated on every page
  and no row split across a break — a receipt that runs to more than one page
  carries no page number, because the print pipeline cannot place one without a
  margin box Chrome does not implement. The toolbar, hint, rail and top bar are absent
  from the paper, the tinted table head prints, and the summary block stays on the
  same page as the last rows. The screen sheet and the paper share one text column —
  703 px — because the screen padding is now the print margin of 12 mm rather than
  22 px, so a line wraps in the same place in both, and a 40-line receipt is the
  only case that differs at all, by pagination the preview has no equivalent for.
  Everything the fixture wrote was removed afterwards and every affected demo table
  compared before and after: no drift, and the receipt counter back to no row.

  That check changed three things. The unused `receipt_include_evidence` setting was
  dropped: nothing prints a photo appendix yet, so the toggle promised a document
  the sheet cannot produce. 0041 is unreleased and was edited in place (re-apply,
  then `db:migrate` applied 1 and 0); the type, the query and the schema test lost
  the field with it. The line table gained an `sr-only` caption. And the copy with no
  money columns no longer says so: "Amounts are not shown on this copy" was printed
  on the sheet a staff member hands a supplier, announcing an omission on a document
  that is meant to read as complete for its reader; the summary simply has no totals
  block instead. Rows also refuse to split across a page break.

  Not done: no physical print and no native print-dialog preview — the PDF came from
  Chromium's own print pipeline, which is the engine the dialog uses, but the
  checkbox a person sees ("Background graphics" is off by default there) was not
  exercised. The logo waits for the branding upload (S6), the photo appendix for the
  gallery and signed URLs (S4), and nothing links to this route until the receipts
  list lands (S3). A receipt note is not printed because nothing writes
  `purchase_receipts.notes` yet. Nothing committed.

- **2026-12-06 — PO receipts S1: the schema a printed receipt needs** (branch
  `feature/po-receipts-attachments`, uncommitted; the agreed scope is
  `local/prototypes/po-receipts/scope.html`, decisions D1–D10). Migration `0041`
  (42 tracked) adds `purchase_receipts.receipt_number` — `RCPT-0001`, unique per
  business, backfilled in received order and the counter seeded from the result — and
  `delivered_by`; adds `business_receipt_counters`, `purchase_order_attachments`,
  `purchase_receipt_line_evidence` and `business_document_settings`, each with RLS,
  grants and checks that pin a storage or logo path to its own tenant; and recreates
  `private.receive_purchase_order` to accept `p_delivered_by` and `p_evidence`,
  allocate the number from the counter only after every validation has passed, and
  link evidence rows in the same transaction. The three-argument call still resolves
  because the new arguments are defaulted, and the return gains `receipt_number` for
  the replay case. The demo reset now clears evidence, photos, the counter and
  document settings, so a reset business starts again at `RCPT-0001`. A cited photo
  cannot be deleted: the evidence foreign key is RESTRICT, which is R10 in the
  database rather than in a screen. Verified: `db:migrate` applied 1 migration, 42
  tracked, a second run applied 0; `npm run test:db` 232 passed in 22 files,
  including the 16 new cases in `tests/db/receipt-documents.test.ts` — first receipt
  consecutive numbers read from the business counter, two committed concurrent
  deliveries numbered in sequence with the second queued on the counter row, a
  replay returning the same
  id and number with the counter unchanged, a refused over-receipt spending no
  number, a photo from another order and a photo from another business both refused
  with "attachment not on this order" and no receipt written, a cited photo refused
  with `23503` while an unreferenced one deletes, the storage path/type/size/
  dimension checks, settings writable by an owner and refused for staff, and the
  reset clearing all five tables then renumbering from one. `npm run check` 0,
  `npm run test` 366 passed in 52 files, `npm run build` 0, `secrets:check ok`. The
  existing receiving, ledger and tenant-isolation tests pass unchanged (their
  three-argument calls run through the new defaults). Not done: no route, query or
  screen reads any of this yet (S2–S6), nothing applied to hosted, nothing
  committed.

  Re-reviewed before commit. The two attachment path checks collapsed into one that
  pins the tenant, the order and the file name; the counter lost an `updated_at`
  nothing read; the receive body lost a second over-receipt check the locked first
  read had already made unreachable, and now writes evidence in a single
  `INSERT … SELECT DISTINCT` instead of aggregating into an array first. The
  numbering tests read their base from the counter instead of asserting `RCPT-0001`,
  so the file is order-independent. Re-verified: `db:migrate` applied 1 then 0,
  `db:seed` twice in a row (239 products, 238 movements, 4 orders both times, no
  receipt rows touched), `test:db` 232 in 22 files, the receipts file twice back to
  back so the second run starts from a non-zero counter, `check` 0, `test` 366 in 52
  files.

- **2026-12-04 — Local Supabase replaces compose Postgres; the auth shim and sync path are deleted** (branch `feat/local-supabase-migration`, unmerged).
  `supabase@3.5.0` is pinned and `supabase start` provides Postgres 17, GoTrue,
  Storage, PostgREST and Inbucket on 54321–54324. All 14 accounts were recreated
  in GoTrue with their original UUIDs (GoTrue honours an explicit `id`), and the
  business data restored exactly (products 223, movements 221, members 13 after the
  seed). RLS was proved against real `auth.uid()`: an owner sees 220 products
  across 2 businesses, Demo Cafe staff 60 in 1, a non-member 0, anon 0 — the same
  counts through password grant → JWT → PostgREST. `app_user` is minted in local
  Supabase (`DATABASE_URL_APP` → 54322; bare reads denied 42501) and the invite
  visitor tests now connect as the role instead of `SET ROLE` (the local owner is
  not a superuser). `db/seed` creates its three fixture accounts through the GoTrue
  admin API (`db/seed-auth.ts`, loopback-guarded) and stays idempotent; the shim
  files, `db:link-user`, `db:sync-auth`, `needsAuthShim` and the confirm-route
  write are deleted, and CI starts the Supabase stack instead of a pg-service.
  Gates on the deletion: `check` 0, `test` 338 passed in 42 files, `test:db` 215
  passed in 21 files, `build` 0, `secrets:check ok`.

- **2026-12-04 — One display-name lookup; seeded members can be removed.**
  `db/migrations/0040_member_display_name.sql` (41 tracked) adds
  `private.member_display_name(uuid)` — full name, else the address local part, else "A
  teammate" — and the roster, the claim, both member events and the feed call it; the
  roster's column is now `display_name`, since that is what it is. Removing or renaming a
  seeded member returned "Reload the page and try again." before any SQL ran:
  `memberRefSchema` and `memberChangeSchema` used `z.uuid()`, which enforces RFC 4122
  version and variant nibbles and so refuses the seed's ids (`cccccccc-…`); both are
  `z.guid()` now, the loose form the invite schemas already used. Verified:
  `db:migrate` applied 1 of 41; inside a rolled-back transaction as the owner,
  `private.remove_member` on `staff@demo-cafe.invalid` returned `{"removed": true}` and
  wrote "Removed Tomas Ferreira from the team"; the roster returns `display_name` for all
  five members (names where the account has one, the address local part where not); the
  new unit case accepts the seeded id in both member schemas; `test:db` 215 passed in 21
  files, `test` 344 passed in 43 files, `check` 0, `build` 0, `secrets:check ok`.

- **2026-12-04 — Demo accounts are named; `link-user` can name an account.**
  `db/seed.ts` writes `raw_user_meta_data ->> 'full_name'` for the three demo accounts
  (Amina Haddad, Priya Nair, Tomas Ferreira) and repairs an older database on a re-run,
  so the roster and the feed show people instead of `owner@demo-cafe`.
  `db/link-user.ts` takes `--name "Full Name"`, the path for a real account that signed
  in without the app's registration. Verified: `npm run db:seed` reported 3 demo users
  and the three names are in `auth.users`; `db:link-user -- 7de96fda… owner@cafe.test
cafe --name "Apu"` linked the account and wrote the name (its first run failed on an
  untyped `$2` inside `jsonb_build_object`, fixed with a cast, and the transaction rolled
  back); the historical `member.role_changed` row was re-run through the 0039 statement so
  it reads "Changed Apu's role". Gates for this slice: `test:db` 215 passed in 21
  files, `test` 343 passed in 43 files, `check` 0, `build` 0, `secrets:check ok`.

- **2026-12-04 — A role change reads as tags, not as words in the sentence.**
  `db/migrations/0039_member_role_tags.sql` (40 tracked) writes "Changed <name>'s role"
  and keeps `from`/`to` in `detail`; existing rows were rewritten. `src/lib/activity.ts`
  exposes the pair on the entry, and `src/components/activity/activity-row.tsx` draws
  two role tags with a decorative arrow, wrapped in one element labelled
  "Owner to Viewer" for a screen reader, so the roles are never spelled twice.
  Verified: `db:migrate` applied 1 of 40; the dev database's row now reads "Changed
  owner's role" with `from` owner / `to` viewer; `test:db` 215 passed in 21 files (the
  role-change test asserts the new sentence); the new `tests/unit/activity-row.test.ts`
  renders the row and asserts both tags, the `aria-label`, and that the sentence
  carries no roles and no extra "from"/"to" words (2 tests). `check` 0, `test` 343 passed in 43 files, `build` 0,
  `secrets:check ok`. Not seen in the browser: the activity page still stops on its
  loading skeleton in the preview panel, as before.

- **2026-12-04 — Member events and the feed's byline name the person.**
  `db/migrations/0037_member_event_names.sql` (38 tracked) rebuilds the existing
  `member.role_changed` and `member.removed` rows from the member id and roles they
  already carry, and both functions now take the name from
  `raw_user_meta_data ->> 'full_name'` with the address local part as fallback;
  `db/migrations/0038_activity_actor_name.sql` (39 tracked) returns `actor_name`
  instead of `actor_email`, so the byline beside every summary is a name — 0035 had
  hidden a join's summary while its byline still showed the newcomer's handle.
  Verified: `npm run db:migrate` applied 1 of 38, then 1 of 39; the staff role's feed
  reads "George Michael joined through an invite link · George Michael"; inside a
  rolled-back transaction the role-change backfill turned a stored "Changed
  codemen.salman+staff2 from owner to staff" into "Changed George Michael from owner to
  staff"; `npm run test:db` 215 passed in 21 files (the roster test asserts names and
  the fallback for an unnamed account, the role-change and removal tests assert the
  written sentences), `npm run check` 0, `npm run test` 341 passed in 42 files,
  `npm run build` 0, `secrets:check ok`. Not exercised in the browser: the activity
  page was not reloaded after these two migrations.

- **2026-12-04 — The roster and the feed name people, not addresses.**
  `db/migrations/0036_member_names.sql` (37 tracked) adds `full_name` to
  `private.business_members_list` (dropped and recreated for the new return type, its
  grants restored), records the joiner's name in `claim_business_invite`, rewrites the
  `invite.claimed` rows written before it, and drops 0035's neutral rewrite from
  `activity_feed` so every member reads the stored sentence; mint and revoke stay
  owner-only. `src/lib/members.ts` reads `full_name` and falls back to the address's
  local part for an account that never gave one. Verified: `npm run db:migrate`
  applied 1 of 37; the three old claim rows now read "John Doe", "George Michael" and
  "Salman Khan joined through an invite link", and the staff role's feed returns those
  sentences with no mint or revoke row; the roster returns `full_name` for the two
  accounts that have one and null for the rest. `npm run test:db` 215 passed in 21
  files (the roster test asserts the name, the claim test asserts the sentence),
  `npm run check` 0, `npm run test` 341 passed in 42 files, `npm run build` 0,
  `secrets:check ok`. In the browser the Settings page rendered the roster with
  "John Doe" and "George Michael"; it then fell back to its loading skeleton and kept
  re-requesting, which the dev server log shows as a compile per request — the tab's
  Fast Refresh loop, not the page, so the page was seen once and not held on screen.

- **2026-12-04 — Invitation activity is owner-only; team rows on one line.**
  `db/migrations/0035_activity_invites_owner_only.sql` (36 tracked) recomputes owner
  status inside `private.activity_feed`, drops `invite.created` and `invite.revoked`
  for non-owners, and rewrites `invite.claimed` to "A teammate joined through an
  invite link." for them, because the stored sentence names the joiner's address;
  `src/lib/activity.ts` and the feed's `ACTION_LABELS` gained the three invite
  actions. The Settings roster dropped the caption above each role select and now
  puts name, address, role, Save and Remove on one line, wrapping only when the
  width forces it. Verified: `npm run db:migrate` applied 1 of 36 tracked
  migrations; `npm run check` 0; `npm run test:db` 215 passed in 21 files, including
  the new "invitation activity" case (owner 3 invite rows, staff none of
  created/revoked and the neutral claim summary, viewer 1); `npm run test` 341
  passed in 42 files; `npm run build` 0; `secrets:check ok`. In the browser at
  1200px a roster row measures 47px against the previous stacked layout, and the
  invite rows wrap at 900px, as intended. The activity page itself could not be
  re-checked in the browser: every data page stayed on its loading shell while the
  server was returning the rendered payload, on a restarted dev server, a cleared
  `.next`, and a production build; the rule is covered by the database test above.

- **2026-12-05 — Import review lists expand (`febf70d` on branch
  `feat/import-error-expansion`).** Both review steps render errors/warnings
  through a shared `CappedList`: capped at 30/8 with a "Show all N (M more)"
  button, expandable to every entry and collapsible, resetting on re-upload.
  The fix-the-file advice now always shows with errors. Covered by
  `tests/unit/capped-list.test.ts` (4 tests).

- **2026-12-05 — Local stack trimmed.** `npm run db:start` excludes
  realtime, imgproxy, edge-runtime, analytics and the pooler (8 containers,
  vector crash-loop gone); studio, storage and Inbucket stay. Verified on the
  trimmed stack: seed idempotent, check 0, test 338/42, test:db 215/21,
  build 0, secrets:check ok.

- **2026-12-05 — Compose decommissioned (Phase G).** `docker-compose.yml`
  deleted, `db:up` removed, the empty-DB notice points at `npx supabase
start` + `db:seed:auth`/`db:seed`, and `new-ports` writes the local
  Supabase owner URL default. Containers `inventory-test-db-1` /
  `-mailpit-1` and volume `inventory-test_pgdata` removed; `backup/`
  retains the dumps. Verified after removal: stack healthy, seed
  idempotent. Gates: check 0, test 338/42, test:db 215/21, build 0,
  secrets:check ok.

- **2026-12-05 — Seeds converged (Phase F).** `db/seed.ts` is the one demo
  seed: it takes `<cafeOwner> [<retailOwner> [<cafeStaff>]]`, defaults to the
  local fixture ids with no arguments, verifies each id read-only against
  `auth.users`, and never writes identity. Fixture creation moved to
  `db/seed-auth.ts` (`npm run db:seed:auth`). `db/seed-hosted.ts` deleted;
  `db/seed-account.ts` lost `--hosted` and both refusal guards — both CLIs
  share one `DATABASE_URL` contract (`databasePoolConfig` in `db/env.ts`:
  loopback connects plain, remote hosts get pooler TLS, 6543 switches to
  session mode). `DEMO_USERS` lives in `db/seed-demo.ts`. Decision in
  `docs/decisions/0025-seed-convergence.md` (supersedes DR5 of 0017). Verified
  locally: `db:seed:auth` 0 created / 3 updated twice; `db:seed` twice with
  identical counts (6 businesses, 3 memberships, 223 products, 221 opening
  movements, 4 orders — the Phase E baseline); bad-UUID and unknown-user ids
  refused with no writes; `db:seed:account` dry run prints the database host
  and refuses a non-empty business without `--replace`. Gates:
  check 0, test 338/42, test:db 215/21, build 0, secrets:check ok. CI runs
  `db:seed:auth` before the double seed.

- **2026-11-26 — Demo reset removed from Settings; guarded account seeding CLI
  added.** Deleted `src/components/settings/reset-demo-panel.tsx`,
  `src/app/(app)/settings/actions.ts` and `src/lib/demo.ts`; Settings no longer
  computes demo counts and has no reset control or copy. Added
  `db/seed-account.ts` and `npm run db:seed:account`, which targets an existing
  business UUID with an owner, never creates users or businesses, prints a dry run
  by default, requires `SEED <name>` or `REPLACE <name>` with `--apply`, requires
  `--replace` for a non-empty business, refuses a non-loopback URL without
  `--hosted`, and requires `--production` plus
  `ALLOW_PRODUCTION_DEMO_SEED=1` in production. It reuses `buildResetPayload` and
  `private.reset_demo_business` in one transaction. Verified on a disposable local
  business: empty seed reported 60 products, 9 suppliers, 9 categories, 2 orders
  and 59 movements; a second run without `--replace`, a missing confirmation and a
  wrong replacement phrase were each refused; the exact replacement succeeded with
  60 products/59 movements; the fixture was removed and Demo Cafe stayed at
  60/59. Also checked the UUID, non-loopback and production refusals. Gates:
  `npm run lint` 0 errors (2 pre-existing warnings), `npm run typecheck` 0,
  `format:check` clean, `npm run test` 299 passed in 38 files, `npm run test:db`
  168 passed in 17 files, `npm run build` 0, `secrets:check ok`. Hosted CLI and a
  hosted account were not exercised.

- **2026-11-26 — Hosted migrations `0013`–`0024` applied; stage on `main`
  `fca2d18`.**
  `npm run db:migrate:hosted` moved the hosted database from 13 to **25 tracked
  migrations**. Read-only verification found every new object: `product_suppliers`,
  `csv_imports`, `activity_log`, `stocktake_sessions`, `product_last_price`, the
  `0015` receipt breakdown columns, `0018` target stock, `0020` barcode and its
  index, and the activity, stocktake, import and reset functions. The `0015`
  backfill had no receipt rows to change. `0019` dropped `products.supplier_id`
  and `supplier_sku` after leaving **220 default links for 220 products**, with no
  product holding two defaults and none without one. The function bodies carry the
  `0023` coalesce update, the `0024` `csv_imports` delete and the supplier
  blank-cell rule. Through `SUPABASE_DB_URL_APP`, `app_user` connects, is a member
  of `authenticated`, cannot bypass RLS, can read `csv_imports` and
  `product_suppliers`, and can execute `import_products`, `import_suppliers` and
  `reset_demo_business`; `INSERT` on `csv_imports` is correctly denied. The stage
  serves the new build (`/zxing/zxing_reader.wasm` 200) and `/` and `/import` send a
  signed-out visitor to `/sign-in`. `activity_log`, `csv_imports` and
  `stocktake_sessions` are empty on hosted, as expected before first use.
  **Not verified:** a signed-in stage walk; no hosted account credentials here.

- **2026-11-26 — Slice H review fixes: partial product updates and reset history
  (merged to `main` as `fca2d18`; H2 included).**
  `0023_import_update_preserves_fields.sql` re-creates `private.import_products`
  so an existing SKU applies only the values the file carries: a blank cell, or a
  column that is not mapped, keeps the stored barcode, category, unit, cost,
  selling price, reorder level, target stock and description. A new product still
  gets the defaults (unit `ea`, cost 0, reorder 0). `ImportValues` keeps a blank
  unit, cost and reorder level as `null`, and the review shows “—” for a blank cost
  instead of $0.00. This is DR4 in `docs/decisions/0015-csv-import.md`, revised
  after the manual checklist found that a four-column price list cleared the rest
  of the product.
  `0024_reset_clears_import_history.sql` adds one DELETE to
  `private.reset_demo_business`, so a demo reset clears `csv_imports` with the rest
  of the business data; Recent imports is empty afterwards. The reset's counts and
  all other behaviour are unchanged.
  **Verified:** `npm run db:migrate` applied 2 migrations (25 tracked locally);
  `npm run check` exit 0 (0 errors, the same 2 pre-existing warnings in
  `src/lib/permissions.ts`); `npm run test` 299 passed in 38 files;
  `npm run test:db` 168 passed in 17 files, including 3 new tests in
  `tests/db/csv-import.test.ts` (a partial update keeps every uncarried field and a
  blank barcode, a carried value still applies, a new product gets defaults from
  blank cells) and 1 in `tests/db/reset-demo.test.ts` (the target business's
  history is cleared, another business's row remains); `npm run build` exit 0 with
  `/import`; `npm run secrets:check` ok.
  **Verified live (2026-11-26):** signed in as `owner@cafe.test` in Demo Cafe and
  uploaded `partial-update.csv` (SKU, Product name, Selling price, Barcode, Unit of
  measure) with the barcode and unit cells blank, chose Fresh Fields Produce for
  the file and ticked “Update existing products”. Review showed “—” for the blank
  cost and 1 update; the confirmed run reported “1 updated” and listed the file
  under Recent imports. Before and after SQL showed the selling price move 4.50 →
  6.20 while the barcode, category Produce, unit kg, cost 2.10, reorder 6, target
  25 and the description were unchanged. Settings → RESET then reported “Demo data
  restored: 60 products, 9 suppliers, 2 orders and 59 opening movements”; `/import`
  showed no Recent imports and Demo Cafe held no `csv_imports` rows. An
  existing-SKU row still needs a supplier, and choosing one moves the default
  link: that is the documented import rule, not a regression.
  `0022`–`0024` were local only until the hosted migration on 2026-11-26, which
  moved the stage to 25 tracked migrations.

- **2026-11-26 — Slice H2 built: supplier CSV import (branch `feat/csv-import`,
  stacked on H1; not merged or deployed).**
  `0022_supplier_import.sql` adds `private.import_suppliers`. The function checks
  membership and owner/staff, returns the first counts on a replay, and validates
  every row again: name 1–120 and unique inside the file, contact 80, email 120
  and syntactically valid, phone 40, address 200, notes 2,000, lead time a whole
  0–365 days. A name already in the business is refused unless “Update existing
  suppliers” was chosen, and an update never clears a stored field: each optional
  column is `coalesce(new, existing)`, so a names-only list cannot wipe a phone
  number. The name itself never changes. An archived supplier is refused rather
  than resurrected, and the run writes one `import.completed` event.
  `/import` gained a Products | Suppliers switch (`/import?kind=suppliers`) and the
  Suppliers screen links to it from its header and empty state. Supplier columns,
  aliases, limits, mapping, header suggestion, evaluation and the payload schema
  live in `src/lib/import-input.ts`, sharing the deterministic mapper with
  products. The CSV reading path moved to
  `src/components/import/read-csv-file.ts` and the history list to
  `src/components/import/import-history.tsx`; the product screen uses both, with
  its behaviour unchanged.
  **Verified:** `npm run db:migrate` applied 1 migration (23 tracked locally);
  `npm run check` exit 0 (0 errors, the same 2 pre-existing warnings in
  `src/lib/permissions.ts`); `npm run test` 299 passed in 38 files, including 16
  supplier contract tests; `npm run test:db` 164 passed in 17 files, including 9
  in `tests/db/supplier-import.test.ts`; `npm run build` exit 0;
  `npm run secrets:check` ok.
  **Not verified:** the supplier screen was not walked in a browser and no real
  file was chosen through the dialog; the template download and the update /
  partial toggles were not clicked (they are covered by the contract and database
  tests). Supplier export and the import/export round-trip remain unbuilt.
  `0021`–`0022` are local only; hosted is still at 13 tracked migrations.

- **2026-11-26 — Slice H1 built: product CSV import (branch `feat/csv-import`,
  stacked on `feat/barcode-qr`, not merged or deployed).**
  `0021_csv_import.sql` adds `csv_imports` (history and the idempotency lock,
  read-only for the application role) and `private.import_products`. The function
  checks membership and owner/staff, returns the first counts on a replay,
  validates every field again, resolves suppliers case-insensitively and refuses
  ambiguity, creates categories and suppliers only when allowed, writes one
  default `product_suppliers` link, and writes one `opening` movement per new
  product with a positive balance. Existing SKUs update catalogue fields only;
  opening stock on an existing SKU is refused. One `import.completed` event is
  written per run.
  `/import` is a four-step page reached from the Products header and empty state
  and from Settings: upload a CSV or the template, map columns, review every row
  and its errors, choose update/create/partial options, then confirm. Mapping,
  limits and evaluation live in `src/lib/import-input.ts`; the browser parses with
  Papa Parse but posts only mapped rows. Preview and confirm share one evaluator;
  the database function is the final authority.
  **Verified:** `npm run db:migrate` applied 1 migration (22 tracked locally);
  `npm run check` exit 0 (0 errors, the same 2 pre-existing warnings in
  `src/lib/permissions.ts`); `npm run test` 274 passed in 37 files, including 28
  import contract tests; `npm run test:db` 155 passed in 16 files, including 12 in
  `tests/db/csv-import.test.ts`; `npm run build` exit 0 with `/import` in the route
  table; `npm run secrets:check` ok.
  **Browser walk (2026-11-26, local, signed in as `owner@cafe.test`):** the
  Products header showed **Import**; `/import` accepted a two-row CSV, mapped
  both columns by Header, selected the file supplier, reviewed 2 new products
  with 0 errors and 1 opening balance, confirmed, and showed **Import complete**.
  The catalogue search then rendered Walk coffee with 5 on hand, and `/import`
  listed the history row. The walk rows were deleted afterwards and Demo Cafe is
  back to its baseline. At 390px the choose, mapping and review views each had 0px
  horizontal overflow (the file was set at desktop width).
  **Not verified:** the native file dialog and the template download were not
  clicked; update, create-supplier, create-category and partial options were not
  driven through the screen (they are covered by the contract and DB tests); the
  viewer role, the empty-catalogue entry link and a hosted deployment were not
  walked. Value-shape mapping proposals from the prototype are not in H1; mapping
  is header/alias, a suggested header row and manual override. Supplier
  import/export (H2) is not built. `0021` is local only; hosted is still at 13
  tracked migrations.
  **Follow-up fixes (2026-11-26):** interior blank rows now reach the evaluator
  and count as skipped, while only the final line terminator is trimmed. Empty
  files and undetectable delimiters get plain sentences instead of Papa errors.
  CSV bytes decode as strict UTF-8, UTF-16 with a BOM, or Windows-1252 with a
  visible notice. The picker offers `.tsv`, and messages say Row rather than Line.
  The 16-file lab re-ran every fixture: the messy file reports 10 rows, 3 new, 6
  errors and 1 skipped; empty and JSON files explain the problem; the Latin-1 file
  reviews `Café beans` as new; the title-row file maps at Row 4. No confirm was
  clicked. **Header suggestion (2026-11-26):** the first five records are scored;
  a row must map Product name and SKU, exact labels beat aliases, full-width rows
  beat one-cell titles, and mapped columns with data below beat an empty shell. The
  best row is preselected with a “Suggested” label and remains changeable. The
  title-row fixture selects Row 4 without the manual step; a headerless file gets
  no suggestion. **Verified:** `npm run check` exit 0 (0 errors, the same 2
  pre-existing warnings in `src/lib/permissions.ts`); `npm run test` 283 passed in
  37 files, including 37 import contract tests; `npm run build` exit 0 with
  `/import`; `npm run secrets:check` ok.

- **2026-11-25 — Slice G built: optional barcodes, printable QR labels and
  Android scanning (branch `feat/barcode-qr`, stacked on `feat/product-suppliers`,
  not merged or deployed).**
  `0020_product_barcode.sql` adds nullable `products.barcode` and a partial
  `(business_id, barcode)` index. It is indexed but deliberately not unique: the
  same manufacturer barcode can identify a case and a unit, so a scan can return a
  chooser. The product form and panel carry the field, and catalogue search now
  matches name, SKU or barcode. The Zod boundary trims it, caps it at 80 characters
  and stores blank as null; there is no checksum validation.
  **Labels:** `/products/labels` prints one product from the panel or the current
  filtered list. Each label is a server-rendered SVG QR of
  `<origin>/scan/<product uuid>`, plus name, SKU, the default supplier's code and
  the barcode. The QR contains only the stable id, so reprinting cannot encode a
  stale price or quantity. The sheet is A4 at 63.5 × 38.1 mm, three columns by
  **seven** rows (21 labels); the plan's 3 × 8 grid is 304.8 mm tall and cannot fit
  A4. Print CSS hides the shell and breaks between sheets. `qrcode` is the only
  new server-side dependency.
  **Scanning:** `/scan` resolves a typed barcode or SKU on the server and redirects
  a single match into the product panel; several matches stay as a chooser;
  `/scan/<uuid>` is the QR landing route. Both run through `withTenant`, so a
  foreign id is indistinguishable from a missing one. Camera scanning captures
  frames on the main thread and transfers `ImageData` to a worker; the worker uses
  the native `BarcodeDetector` by default. If that is absent or fails, it lazily
  imports `zxing-wasm/reader` and instantiates the reader wasm from
  `public/zxing/` — the package's CDN path is blocked and the wasm is fetched only
  after the fallback is needed. A browser other than Chrome on Android gets a
  short “best on Chrome for Android” note but still gets the camera when the
  capabilities exist. A device reporting at most 2 GB of memory or 2 CPU threads
  gets an alert, the button changes to **Try camera anyway**, and framing is
  reduced; absence of both signals is reported as unknown, not guessed. Manual
  entry and USB-scanner input remain available everywhere.
  **Verified:** `npm run db:migrate` applied 1 migration (21 tracked), and the
  local schema has the `barcode` column and
  `products_business_barcode_idx` index. `npm run check` exit 0 (0 errors, the same
  2 pre-existing warnings in `src/lib/permissions.ts`); `npm run test` 246 passed
  in 36 files; `npm run test:db` 143 passed in 15 files, including
  `tests/db/product-labels.test.ts` (3: default supplier code, barcode search,
  archived filter, tenant boundary) and `tests/db/scan.test.ts` (5: duplicate-code
  chooser, case-insensitive SKU, QR URL, tenant boundary, unknown code).
  `npm run build` exit 0 (the route table lists `/products/labels`, `/scan` and
  `/scan/[code]`); `npm run secrets:check` ok.
  **Browser walk (2026-11-25, visible local Chromium, signed in as
  `owner@cafe.test`):** the product header showed **Scan** and **Print labels**.
  Typing `CAF-020` opened Pork belly; then setting its barcode to `9300675024235`
  in the product form saved, the panel displayed it, and
  `/scan?code=9300675024235` plus the same search in the catalogue both resolved to
  Pork belly. `/scan/<pork-id>` redirected to its panel. A temporary duplicate
  barcode on Bacon showed the two-product chooser, and choosing Bacon opened it;
  Bacon's barcode was then cleared. The single-product label page rendered one
  63.5 × 38.1 mm label with a server-rendered SVG, and the panel's **Print label**
  link carried the product id.
  **Headless scanner walk (2026-11-25, Playwright Chromium, signed in as
  `owner@cafe.test`, canvas-fed fake camera):** desktop `/scan` showed the
  Chrome-for-Android advisory and the start button; no `/zxing_reader.wasm`
  request occurred before start. With `BarcodeDetector` removed, starting the
  camera made exactly one wasm request and reached "Scanning with the on-device
  fallback"; a generated QR frame then decoded to the Pork belly panel with no
  console errors. A device with 2 GB and 2 CPU threads showed "This device may
  struggle to scan" and **Try camera anyway**. An Android Chrome user agent showed
  no advisory and kept the start button.
  **Not verified:** no physical Android, iPhone or low-end device camera was used;
  permission, focus, real label decoding and thermal/battery cost are untested.
  The native worker path was not exercised because headless Chromium has no
  `BarcodeDetector`; the WASM fallback was. The print dialog and a physical print
  were not opened; multi-page label pagination, a viewer, narrow widths, and
  anything deployed were not walked. `0020` is local only and needs
  `npm run db:migrate:hosted` before this code ships.

- **2026-11-25 — Slice F built: multiple suppliers per product (branch
  `feat/product-suppliers`, stacked on `feat/reorder-suggestions`, not merged or
  deployed).**
  `0019_product_suppliers.sql` adds `product_suppliers` and makes it the single
  source of truth for a product's suppliers. Each row carries the supplier's own
  code, an optional lead-time override and a default flag. A partial unique index
  permits one default per product; another permits a supplier code once per
  supplier, case-insensitively. The migration backfills one
  default link for every product that had `products.supplier_id`, preserving its
  `supplier_sku`, then drops both product columns. `suppliers.lead_time_days`
  remains the fallback when a link has no override. The demo reset function now
  writes the default links instead of the dropped columns.
  **Reads:** the catalogue, inventory, dashboard and stock report name the default
  supplier. Reorder suggestions join the links, so a product appears once under
  every supplier that can supply it; sent-order quantities are netted per supplier,
  and a supplier card uses the longest effective lead time in its group. The order
  form lists each product under every linked supplier, and order creation/editing
  now refuses a line that the chosen supplier does not supply. Supplier product
  counts and lists also read links, so an alternate is counted once.
  **Screens:** the product form requires a default supplier and labels the code as
  that supplier's. The product panel lists every linked supplier with its code,
  effective lead time and default badge; an alternate can be added with its own
  code and lead-time override, promoted to default, or removed. Removal is refused
  for the default and for a supplier with an open order containing the product.
  **Simplification:** after a fresh-eyes review, the link table has no active flag:
  a link is either present or removed, so there is one default state and no
  activation path to test. The unused `(business_id, id)` index and the redundant
  `(business_id, product_id)` index are gone; the unique
  `(business_id, product_id, supplier_id)` index serves product lookups. The
  product list no longer joins supplier links it never reads, and the edit form
  takes the default supplier and code from the links payload instead of a second
  copy on the product summary. The product list and panel also await their shared
  `PoolClient` in sequence, because pg does not support concurrent queries on one
  client.
  **Verified:** `npm run db:migrate` applied 1 migration (20 tracked) and the
  backfill produced 221 links, 221 defaults and 0 active products without a default
  in the local database; `npx drizzle-kit generate` reports no schema changes. `npm run check` exit 0 (the same 2 pre-existing warnings in
  `permissions.ts`); `npm run test` 230 passed in 33 files; `npm run test:db` 135
  passed in 13 files, including the new `tests/db/product-suppliers.test.ts` (6)
  which covers the no-default count and repair, link listing and supplier counts,
  default promotion keeping the old link, refusal to remove the default, duplicate
  supplier-code refusal, linked supplier options, order refusal for an unlinked
  product, reorder fan-out under both suppliers with the longest lead time, and a
  draft created under the alternate. The tenant-isolation test also reads and writes
  links through RLS. `npm run db:seed` is idempotent (221 products, 3 orders);
  `npm run build` exit 0; `npm run secrets:check` ok.
  **Browser walk (2026-11-25, visible local Chromium tab, signed in as
  `owner@cafe.test`):** the Pork belly panel showed `Harbour Line Meats` as the
  only, default link with no code and no lead time, and eight addable suppliers.
  Adding `Polar Line Frozen` with code `PLF-PORK-20` and a 4-day override saved
  the link and kept Harbour as default; Polar then disappeared from the add list.
  **Make default** moved the DEFAULT badge to Polar and left Harbour as an
  alternate with **Make default** and **Remove** actions. Reorder listed Pork
  belly under both groups with on hand 0, on order 0, target 4, and To order 4;
  Harbour's header read "No lead time recorded" and Polar's read "Usually 4
  calendar days". The new-order form included `Pork belly (CAF-020)` under
  Harbour's meat list and under Polar's frozen list. Harbour was then promoted
  back, and removing Polar left one default link; Reorder kept Pork belly only
  under Harbour, and the order form removed it from Polar's list while keeping it
  under Harbour. The native supplier popup did not accept the automation's
  keyboard or option clicks, so its value was set with a DOM `change` event;
  the code and lead fields and every action button were exercised through the
  normal UI. No purchase order was saved.
  **Not verified:** the duplicate-code refusal in the browser; removing a default
  link or a link with an open order; creating or receiving a draft under an
  alternate; the viewer role; narrow widths; and anything deployed. `0019` drops
  columns, so `npm run db:migrate:hosted` and the matching code must ship
  together.

- **2026-11-25 — Slice E built: reorder suggestions (branch
  `feat/reorder-suggestions`, stacked on `feat/stocktake`, not merged or
  deployed).**
  `0018_reorder_targets.sql` adds a nullable `products.target_stock_level`
  (`numeric(12,3)`, null or ≥ 0). Null is meaningful: it means the suggestion
  doubles the reorder level, computed at read time so changing the reorder level
  moves the target with it. Storing the doubled figure would make an old product
  look deliberately configured. Drizzle's previous snapshot predated the
  hand-written `0013`–`0017` migrations, so its generated SQL tried to recreate
  existing objects; `0018` was replaced with the minimal column change and the
  `0018` snapshot now carries the whole current schema for future diffs.
  **Formula:** one pure function, `src/lib/reorder-input.ts`, used by the read
  path and unit tests: `suggested = max(0, target − on hand − on order)`. On-order
  sums only `ordered` and `partially_received` lines. A draft is not subtracted,
  because nothing has been promised to the supplier, but a product already on the
  supplier's draft is returned with `onDraft` and cannot be selected again. Active
  products without an active supplier are excluded and counted separately.
  **Write path:** `saveReorderSelection` re-checks the supplier and products inside
  the caller's transaction, then creates a draft when the supplier has no open
  order, **extends the existing draft** when one exists, and refuses with a sentence
  when that order is already `ordered` or `partially_received`. It never creates a
  second open order. Lines reuse the product's current cost and the supplier's
  lead time for the expected date. `createPurchaseOrder` and
  `updateDraftPurchaseOrder` now accept an optional `PoolClient`, so the selection
  and its tests join one authenticated transaction.
  **Screens:** a new `/reorder` page after Purchase orders in the rail and the
  phone's More sheet, grouped by supplier with on hand, on order, target (showing
  whether it is set or doubled), an editable suggested quantity, per-product
  selection and one **Create draft order** / **Add to PO-xxxx** action. A sent
  open order makes the group read-only with its reason; viewers see the figures
  without controls. Products gain an optional **Target stock** field and the panel
  shows it when set.
  **Verified:** `npm run db:migrate` applied 1 migration (19 tracked);
  `npm run check` exit 0 (the same 2 pre-existing warnings in `permissions.ts`);
  `npm run test` 229 passed in 33 files; `npm run test:db` 127 passed in 12 files,
  including `tests/db/reorder.test.ts` 8 as `authenticated` — sent-order quantities
  reduce the suggestion while a draft's
  do not, a stored target wins including zero, a null target doubles the reorder
  level, a draft line is marked, another tenant sees nothing, a negative target is
  refused (`23514`), a selection creates one draft with the lead-time date, an
  existing draft is extended to two lines without a second order, and a duplicate
  line, a sent open order, a viewer, a foreign supplier and a product from another
  supplier are all refused; `npm run build` exit 0 (the route table lists
  `/reorder`); `npm run secrets:check` ok.
  **Browser walk (2026-11-25, local as `owner@cafe.test`):** `/reorder` rendered
  34 suggestions across 9 suppliers. Coldstream Dairy (PO-0002, partly received)
  and Fresh Fields Produce (PO-0001, ordered) were read-only with the sentence
  "Receive or close it before ordering more"; the other groups offered editable
  quantities and **Create draft order**. Selecting Chicken stock paste 1kg from
  Basin Dry Goods at its suggested 1 created **PO-0003** and opened its panel:
  Draft, $18.40, "Created from reorder suggestions.", line 1, no deliveries.
  Returning to `/reorder` showed "Draft PO-0003", the row marked "On PO-0003" and
  the action **Add to PO-0003**. The merge of a second line was not submitted in
  the browser; it is covered by `tests/db/reorder.test.ts`. This local demo now
  holds the draft PO-0003.
  **Not verified:** adding a second product to the draft through the screen, the
  error banner, the viewer role on screen, phone and tablet widths, and anything
  deployed — `0013`–`0018` still need `npm run db:migrate:hosted` before this code
  ships.

- **2026-11-25 — Slice D built: stocktake (branch `feat/stocktake`, stacked on
  `feat/activity-log`, not merged or deployed).**
  `0017_stocktake.sql` adds `stocktake_sessions` (reference `ST-0001`, draft /
  completed / cancelled, the scope that built the sheet, starter, completion time)
  and `stocktake_lines` (one active product each, `expected_quantity` snapshotted at
  open, optional `counted_quantity`, and `on_hand_before` / `applied_delta` filled
  at finalise). Both tables are read-only for `authenticated`; a unique index on
  `(business_id, reference_id, product_id)` where `reference_type = 'stocktake'` is
  the ledger's own second lock against a double finalise. `stocktake_lines`'
  product key is deferred so deleting a business cannot fail on cascade order.
  **Functions:** `private.create_stocktake(business, scope)` validates the scope
  (`category_id`, `search`), numbers the sheet and snapshots on-hand for every
  active product in scope; `private.save_stocktake_counts(session, counts)` sets or
  clears counts on a draft sheet and refuses foreign lines; `private.complete_stocktake(session)`
  locks each product, reads the **live** ledger sum, stores `on_hand_before` and
  `applied_delta`, and writes one `adjustment` per non-zero difference with
  `reference_type = 'stocktake'`. The delta is `counted - current`, never
  `counted - expected`: stock that arrived while counting is real stock. The demo
  reset now clears both stocktake tables before products, or its product delete
  would hit the line foreign key.
  **Screens:** a new `/stocktake` page in the rail and the phone's More sheet. It
  starts a sheet from an optional category and name/SKU search, lists previous
  sheets with counted and adjustment totals, and opens a sheet with one counted box
  per product plus **Save counts** and **Complete stocktake**. Completing runs the
  counts and the finalise in one transaction and writes one `stocktake.completed`
  event (counted, adjusted, net) to the activity feed. Viewers see every sheet and
  cannot write; the database refuses them anyway.
  **Verified:** `npm run db:migrate` applied 1 migration (18 tracked);
  `tests/db/stocktake.test.ts` passes 10 tests as `authenticated` — lines snapshot
  on-hand and skip archived products, category and search scope are stored and
  applied, an empty scope / viewer / foreign tenant is refused (`22023`, `42501`,
  `P0002`), counts set and clear and bad or foreign lines are refused, completion
  uses the live ledger (8 on hand, count 6, adjustment −2, one movement), a matching
  count writes no movement, an empty sheet and a second completion and a late count
  are refused, another business sees no sessions or lines, and a demo reset clears a
  sheet without tripping over the product foreign key. `npm run check` exit 0 (the
  same 2 pre-existing warnings in `permissions.ts`), `npm run test` 219 passed in
  32 files, `npm run test:db` 119 passed in 11 files, `npm run build` exit 0 (the
  route table lists `/stocktake`), `npm run secrets:check` ok.
  **Browser walk (2026-11-25, local as `owner@cafe.test`):** the screen showed its
  empty state; a sheet started with the search "Bananas" opened as ST-0001 with one
  line (26 kg expected); entering 20 and confirming **Complete stocktake** showed
  the banner, the list row "Completed · 1/1 · 1 · −6" and the sheet
  "1 counted · 1 adjusted · −6 net" with ledger before 26 and adjustment −6.
  Postgres held one `adjustment` of `-6.000` with reason `Stocktake ST-0001` and the
  session as its reference, and the feed held `stocktake.completed` /
  `Completed ST-0001 · 1 counted, 1 adjusted`. The local demo Bananas on-hand is now 20.
  **Not verified:** the viewer role on the screen (the database refusal is tested),
  phone and tablet widths, a sheet larger than one line, more than one open sheet at
  a time, cancelling a sheet (the status exists but no action is wired), and anything
  deployed — `0013`–`0017` all need `npm run db:migrate:hosted` before this code
  ships.

- **2026-11-25 — Slice C built: activity log (branch `feat/activity-log`, stacked on
  `feat/receiving-discrepancies`, not merged or deployed).**
  `0016_activity_log.sql` adds `activity_log`: business, actor, an action from a
  fixed 15-value list, entity type and id, a summary capped at 300 characters and a
  `jsonb` detail, indexed on `(business_id, created_at desc, id desc)`. Members may
  select, owner and staff may insert, and update and delete are revoked — the log is
  append-only. `private.activity_feed(...)` is the read path: it returns one page with
  the actor's email (`auth.users` is not readable by the application role), checks
  membership itself, filters by area and pages on `(created_at, id)` so two events in
  the same second cannot hide each other. The demo reset now clears the feed, because
  it deletes the rows those events describe.
  **Write path:** one event per change, inserted on the same `withTenant` client as
  the change, so an event and its change commit or roll back together: product
  created/updated/archived/restored (including the catalogue-cost change), supplier
  created/updated/archived/restored, order created/ordered/cancelled/closed short,
  and receipt recorded. A receipt event points at the receipt and carries the order
  id; the ledger is never duplicated into the log. Draft edits write nothing: a draft
  is a notepad, and the feed starts when the order is sent.
  **Screens:** a new `/activity` page (rail, and the phone's More sheet) with area
  filters, day grouping, cursor pagination and rows that open the product, supplier or
  order they name; the dashboard gains a **Recent activity** card of the last six,
  read inside the transaction it already opens.
  **Verified:** `npm run db:migrate` applied 1 migration (17 tracked);
  `tests/db/activity-log.test.ts` passes 7 tests as `authenticated` — an event rolls
  back with the change it describes, a viewer's insert is refused (`42501`), update
  and delete are refused, another business's events are invisible and its feed raises
  `P0002`, the feed returns the actor's email and filters by area, paging on
  `(created_at, id)` returns every event exactly once, and a receipt event points at a
  receipt that exists. `npm run check` exit 0 (the same 2 pre-existing warnings),
  `npm run test` 211 passed in 31 files, `npm run test:db` 109 passed in 10 files,
  `npm run build` exit 0, `npm run secrets:check` ok.
  **Browser walk (2026-11-25, local, `owner@cafe.test`):** the activity page showed
  its empty state, then a product edit — Bananas' reorder level from 8 to 10 in the
  product panel — produced "Updated Bananas / Product changed · owner" under Today;
  the Suppliers filter showed its empty state; the dashboard card showed the same
  event. The stored row is `product.updated`, entity the product, detail
  `{"sku": "CAF-008"}`.
  **Not verified:** an event from a second user (the actor label's fallback is
  untested), order and receipt events in a browser (they are covered by the database
  tests only), pagination beyond one page, and anything deployed — `0013`–`0016` all
  need `npm run db:migrate:hosted` before this code ships.

- **2026-11-25 — Slice B of the feature extension built: receiving discrepancies and
  closing short (branch `feat/receiving-discrepancies`, stacked on
  `feat/supplier-price-facts`, not merged or deployed).**
  `0015_receiving_discrepancies.sql` adds `quantity_accepted`, `quantity_damaged`,
  `quantity_rejected` and `discrepancy_reason` to `purchase_receipt_lines`, backfills
  `accepted = received` (so every earlier receipt reads as fully accepted) and adds
  checks that the three parts add up to what arrived and none is negative;
  `purchase_orders` gains `closed_short_at` and `close_reason`.
  `private.receive_purchase_order` keeps its signature but its payload now carries
  the split: `received` is what arrived, and only `quantity_accepted` writes a
  `stock_movements` row, so damaged or rejected stock cannot inflate on-hand and a
  delivery that was entirely unusable writes no movement at all. `received_quantity`
  still rises by `received`, so outstanding stays ordered minus arrived. New
  `private.close_purchase_order_short(uuid, text)` moves `partially_received` →
  `received` with a reason and leaves the line balances exactly as they were; the
  one-open-order-per-supplier index ignores closed orders, so the supplier can be
  ordered from again without cancelling the history.
  **Server:** the receiving schema takes accepted, damaged, rejected and a note — a
  discrepancy without the note is refused — and what arrived is computed server-side
  (`arrivedQuantity`) rather than trusted from the browser. A line left at zero across
  all three boxes is dropped as untouched. The panel lists each delivery as
  "5 in · 1 short" and offers a close-short form with a confirmation and a reason; an
  order closed short shows the reason and when.
  **Verified:** `npm run db:migrate` applied 1 migration (16 tracked);
  `tests/db/purchase-orders.test.ts` adds 7 tests (25 total): the split receives 8
  arrived as 7 accepted + 1 damaged, leaves 8 on the line and posts 7 to stock; a
  fully damaged delivery posts no movement; a breakdown that does not add up writes
  nothing (`22023`); a discrepancy without a note is refused; close-short records the
  reason and lets the same supplier be ordered again; closing an ordered-but-untouched
  order and a blank reason are both refused (`22023`). `npm run check` exit 0 (the
  same 2 pre-existing warnings), `npm run test` 211 passed in 31 files,
  `npm run test:db` 102 passed in 9 files, `npm run build` exit 0,
  `npm run secrets:check` ok.
  **Browser walk (2026-11-25, local, signed in as `owner@cafe.test`):** marked draft
  PO-0002 (Coldstream Dairy) as ordered, then received Eggs as 5 accepted + 1 damaged
  with "One tray cracked in transit" and left the milk line at zero. The panel showed
  Partly received, Eggs in 6 / due 0, Milk in 0 / due 24, and the delivery as
  "5 in · 1 short". The database held 6 arrived / 5 accepted / 1 damaged and one `+5`
  movement, with no milk line and no milk movement. Closed the balance short with
  "Dairy cut the standing order": status Received, the reason and timestamp displayed,
  the receive form and close control gone, line balances unchanged.
  **Not verified:** the viewer role on receiving, the over-receipt message in the
  browser (it is covered by the database tests), splits across more than two lines,
  and anything deployed — `0013`, `0014` and `0015` all need
  `npm run db:migrate:hosted` before this code ships.

- **2026-11-25 — Slice A of the feature extension built: supplier facts from the existing
  books (branch `feat/supplier-price-facts`, not merged or deployed).**
  `0013_supplier_price_facts.sql` adds `suppliers.lead_time_days` (nullable, 0–365),
  `products.supplier_sku` and the partial unique index that stops one supplier using
  the same code twice (case-insensitive), plus `product_last_price` — a
  `security_invoker` view over receipt lines, so "last paid" needed no new table and
  no backfill.
  **Screens:** the supplier form records a lead time and its panel shows it; the
  product form records the supplier's code and its panel shows it; a product panel
  now shows **last paid** beside the catalogue cost with up to five receipts and a
  **Use as cost** action, which is the only path that moves `cost_price`; a draft order
  pre-fills its expected date as today plus the chosen supplier's calendar lead time,
  still editable.
  **Verified:** `npm run db:migrate` applied 1 migration (14 tracked);
  `tests/db/supplier-facts.test.ts` passes 5 tests as `authenticated` — the 0–365
  bound refuses 366/−1, the code index refuses `FF-100`/`ff-100` for one supplier but
  allows it across suppliers and ignores nulls, and the view returns the later of two
  committed receipts while another tenant sees zero rows. `npm run check` exit 0
  (0 errors, the same 2 pre-existing warnings), `npm run test` 207 passed in 31 files, `npm run test:db` 94 passed in 9 files
  (`tests/db/supplier-facts.test.ts` adds 5), `npm run build` exit 0 and
  `npm run secrets:check` ok.
  **Browser walk (2026-11-25, local, signed in as `owner@cafe.test`):** recorded a
  3-day lead time on Harbour Line Meats and the panel showed "3 calendar days"; set
  supplier code `HLM-2201` on Pork belly and the panel showed it; a new order for
  that supplier pre-filled the expected date as 2026-11-28 with the calendar-days
  hint; received PO-0001 in full, after which Potatoes, washed showed "Last paid
  $2.60 per kg on 25 Nov 2026 from Fresh Fields Produce"; changed its catalogue
  cost, saw **Use as cost**, and confirmed it restored $2.60 with the receipt
  untouched.
  **Review fixes (2026-11-25):** the app now reads `lastPaid` from
  `product_last_price` instead of re-deriving it with a second join, so the view is
  the single definition of that figure; `useLastPaidCost` re-derives the price on the
  server and the panel no longer posts an amount, so a crafted form cannot set an
  arbitrary cost. Re-verified in the browser: changing the catalogue cost brought
  back **Use as cost** and the action restored the receipt price. The remaining
  gap is closed too: a supplier code with "No supplier" selected is now refused
  by `productInputSchema` with "Choose a supplier before adding their code, or
  clear the code", so the form keeps what was typed instead of saving a code that
  the partial unique index would never check. `0014_supplier_code_requires_supplier.sql`
  then adds `products_supplier_code_check` (`supplier_sku is null or supplier_id is
not null`), mirrored in `db/schema.ts`, so a direct SQL write cannot store the
  combination either; `tests/db/supplier-facts.test.ts` now proves it with a
  `23514` violation.
  **Not verified:** price history with more than one receipt, lead times of 0 and 1,
  the duplicate-code message in the browser, the viewer role, and anything deployed
  to the stage.

- **2026-11-25 — The stage caught up: migrations `0009`–`0012` applied and `main`
  deployed.** `npm run db:migrate:hosted` applied 4 migrations (9 → 13 tracked)
  **before** the code shipped, so no request could reach a half-migrated database. A
  read-only post-check against the hosted project found all ten panel and
  confirmation functions present as `SECURITY DEFINER`, 8 of 8 `authenticated`
  execute grants, 1 platform admin and 2 registration rows; it writes nothing
  (`local/tmp/hosted-postcheck.ts`). `git push origin main` moved `ad7f251..e460b66`
  (14 commits: registration, the admin panel, approval attach, address confirmation,
  the request-origin fix and the local auth shim). **Verified on the stage after
  deploy:** `/admin` answers `307 → /sign-in?next=%2Fadmin` — that route exists only
  from `3fd4ba7`, so the alias is serving this build — `/sign-in` returns 200 and `/`
  redirects a signed-out visitor to sign-in (all read at 2026-11-25, signed out).
  **Gates on `e460b66`:** `npm run check` exit 0 (0 errors, the same 2 pre-existing
  `src/lib/permissions.ts` warnings), `npm run test` 200 passed in 31 files,
  `npm run build` exit 0, `npm run secrets:check` ok. **Not verified:** no signed-in
  walk of `/admin` or of an approve/attach/confirm action on the stage; the admin
  account's password is not held here, so those paths rest on the database tests.

- **2026-11-24 — A real registration stopped at the local database, and the cause is
  now known.** `codemen.salman+inventorytest1@gmail.com` (“Kuddus Boyati”, business
  “ABC”) registered through the form at 15:24Z, confirmed at 15:24:46 and signed in at
  15:32:13 — all on hosted Auth — but sat on “This account has no business”. The local
  database had **no** `auth.users` row for it, so the insert that should have filed the
  registration failed `signup_requests_user_fk`; the dev log carries
  `auth/confirm: could not record the signup request error: … violates foreign key
constraint "signup_requests_user_fk"`. The confirm route catches that and continues,
  which is why the applicant saw the no-request state rather than an error, and why the
  “Create an account” link on that state appeared to loop: `/register` is a signed-out
  page and the proxy sends a session back to `/`.
  **Repair:** `npx tsx local/tmp/link-and-file.ts <email>` copies the hosted user row
  into the local shim and calls `private.confirm_account`, the same path the panel
  button uses. For this account it reported `requestFiled: true`, status `pending`.
  **Verified after the repair:** signing in as that account shows “Waiting for approval”
  with “We are checking ABC”, and `/admin/registrations` lists one waiting row — ABC,
  Kuddus Boyati, `codemen.salman+inventorytest1@gmail.com`. No account was created and
  no gate was re-run: no source changed.
  **Not a stage defect:** on hosted, auth and data share one database, so this FK is
  satisfied by construction. The remaining product gap is the silent catch in
  `/auth/confirm`, recorded in `docs/known-limitations.md`.

- **2026-11-24 — A reviewer can confirm an address, which is the step that was
  missing for a stalled registration.** `0012_account_confirmation.sql` adds
  `private.confirm_account(user_id)`: SECURITY DEFINER behind the usual
  `is_platform_admin()` guard, it sets `auth.users.email_confirmed_at` and files the
  registration from the sign-up metadata in the same transaction, because approval
  needs a request row and nothing else writes one while confirmation is on. The
  metadata is validated in SQL (business type, name length), an existing decision is
  left alone by `on conflict (user_id) do nothing`, and unusable answers raise `22023`
  instead of confirming silently. The dev auth shim gained
  `raw_user_meta_data jsonb` to match hosted Supabase.
  **Screens:** `/admin/accounts` shows a **Confirm address** button on unconfirmed
  rows (it is no longer read-only), with a sentence explaining that confirming files
  the registration and does not approve it, and a banner distinguishing “filed” from
  “no usable answers”. Failures map to the existing short codes plus the new `answers`.
  **Gates:** `npm run check` 0 errors (2 pre-existing warnings), `npm run test` 194
  passed in 30 files, `npm run test:db` 89 passed in 8 files
  (`tests/db/confirm-account.test.ts` adds 10), `npm run build` exit 0;
  `npm run db:migrate` applied 1 migration, 13 tracked. `secrets:check` (last run
  green, `0011`) was not re-run: no dependency or secret changed.
  **Verified at the database boundary, as `authenticated`:** the address becomes
  confirmed while the application role cannot write `auth.users`; the filed row is
  `pending`, carries the email lowercased and the three answers, and appears in
  `list_signup_requests('pending', …)`; a repeat adds no second row and reports
  `alreadyConfirmed`; an account with no answers, or a partial set, is confirmed with
  nothing filed; a rejected decision keeps its status and note; invalid answers, an
  unknown id, a non-admin and no session are all refused and change nothing.
  **Verified in a browser (local, 1280px, signed in as `owner@cafe.test`):** a seeded
  unconfirmed account (`panel-confirm-a5ae284a@example.invalid`) appeared with
  “address not confirmed · No business · registration never filed” and a **Confirm
  address** button; clicking it redirected to `?done=confirmed&filed=1`, showed
  “Address confirmed and the registration filed. It is waiting in Registrations.”,
  removed the warning and the button, and changed the row's registration to
  “waiting”. `/admin/registrations` then read “1 registration · 1 waiting” with
  “Confirm Walk Cafe — Casey Confirm · panel-confirm-…@example.invalid”. The seeded
  account and its request were deleted afterwards, so the local queue is empty again.
  The app header was seen rendered at the same time — “BUSINESS Demo Cafe Demo Retail
  CAFE Admin owner@cafe.test Sign out”, the Admin link 58×36 and not inside a hidden
  streaming container — so the earlier “Admin link paints with the user menu” stall was
  not a layout defect. **Corrected 2026-12-03:** it was neither the layout nor an
  expired session. The browser was pointed at `127.0.0.1` while `next dev` identifies
  as `localhost`, so Next 16 blocked its dev resources, the RSC payload never loaded
  and nothing hydrated; on `http://localhost:25000` the shell paints (2026-12-03
  entry above).
  **Demo passwords reset:** `owner@cafe.test` is `Owca1234` and
  `codemen.salman+walkthrough2@gmail.com` is `demo1234`. `.env.local` sends local
  sign-in to hosted Supabase Auth, where only a bcrypt hash is stored and the admin API
  needs a service-role key the project does not hold, so the hashes were written as the
  owner: `npx tsx local/tmp/set-password.ts <email> <password>` (pgcrypto in
  `extensions` on Supabase). Both were verified by signing in through the form in the
  browser; the sandbox README carries the owner's password.

- **2026-11-24 — A new local registration files itself, and the wait screen's dead
  link is gone.** Local development signs in through hosted GoTrue while the app reads
  a local Postgres whose `auth.users` is a shim, so an account created by the
  confirmation link had no local row: `signup_requests` failed
  `signup_requests_user_fk`, the request was never written, and the applicant sat on
  “This account has no business”, whose “Create an account” link the proxy bounced
  straight back — a loop with no way out. `src/lib/auth-shim.ts` now holds the one write
  rule: `writeAuthIdentity` upserts `id`, `email`, `email_confirmed_at`, `created_at`
  and `raw_user_meta_data`, moving confirmation forward and never back. `/auth/confirm`
  calls `syncDevAuthUser` with the account it just verified, before it files the
  registration. It is development-only twice over — it runs only when `DATABASE_URL` is
  loopback (`needsAuthShim`, the rule the migrations use) and connects with the compose
  owner role, which no deployed environment has — and a failure is logged rather than
  blocking the redirect. `db:link-user` now copies the hosted row through
  `db/hosted-auth.ts` instead of writing `(id, email)`, which had made a working account
  look unconfirmed and newly joined in the panel; `npm run db:sync-auth -- <email|uuid>`
  (or no argument, for every hosted account) re-links anything registered elsewhere or
  lost to a recreated database. The wait screen's link is now a `signOutAndRegister`
  form button, so re-registering starts by ending the session `/register` objects to.
  **Verified:** `local/tmp/shim-write-check.ts` ran the upsert against compose with a
  throwaway id — the first write inserted, the second (carrying a null confirmation)
  updated without clearing `email_confirmed_at`, and `created_at` and metadata came
  from the payload — then deleted the row. `db:sync-auth -- <walkthrough2>` read the
  hosted row and corrected the local one: “joined” moved from
  2026-11-24T10:14:30.775Z (the moment it was linked) to the hosted
  2026-11-24T06:03:35.087Z, confirmed 06:06:36.035Z. `db:link-user` was not run: it
  shares those two functions. **Not verified:** no confirmation email was spent, so the
  route's call has not been watched from a real link, and the sign-out button was not
  clicked in a browser.
  **Gates:** `npm run check` 0 errors (2 pre-existing warnings in
  `src/lib/permissions.ts`), `npm run test` 200 passed in 31 files
  (`tests/unit/auth-shim.test.ts` adds 6), `npm run build` exit 0. `npm run test:db` and
  `npm run secrets:check` were not run: no SQL migration, dependency or secret changed.

- **2026-11-24 — The panel gained a way out, and its counterpart in the header now
  matches its neighbours.** The **Admin** link added with the reviewer redirect used a
  muted pill that did not measure like the **Sign out** button beside it, so it read as
  a stray disabled control. It now carries the same box — `min-h-[36px]`, 10px padding,
  0.8px `line` border, 4px radius, 12px/500 text, accent hover — and differs only by the
  `hidden min-[600px]:inline-flex` pair that makes it desktop-only. In the other
  direction, `/admin`'s header shows **← Business app** (`/`) when the reviewer also
  belongs to a business, read from the same membership list the app's gate uses; it is
  absent for a reviewer who owns none, where it would only bounce.
  **Verified:** on `/admin` at 1280px the header reads “Stk ADMIN Overview Registrations
  Accounts Businesses ← Business app owner@cafe.test Sign out”, and the link measures
  82×32 with `href="/"`. For the app header the served HTML was compared element by
  element: the Admin link's computed box (36px, 10px/10px, 0.8px, 4px, 12px/500) is
  identical to Sign out's, and the right-hand cluster is `Admin · email · Sign out`. The
  painted header was still unverified in that browser because the shell's suspended
  content stayed in a `[hidden]` streaming container — read at the time as a Suspense
  stall, it was the dev-origin block corrected in the 2026-12-03 entry above.
  **Gates:** `npm run check` 0 errors (2 pre-existing warnings), `npm run test` 191
  passed in 30 files, `npm run build` exit 0; `npm run format:check` re-run after the
  documentation edit. `npm run test:db` and `npm run secrets:check` were not re-run: no
  SQL, dependency or secret changed.

- **2026-11-24 — A reviewer is routed to the queue instead of the wait screen.** The
  app's "requires a business" gate could not tell a reviewer from an applicant: the
  one account that can approve registrations owns no business by design, so signing in
  landed it on `/awaiting-approval`, which then offered to register it for a business.
  `(app)/layout.tsx` now asks `isPlatformAdmin` only on the no-business path and
  redirects through the pure `noBusinessDestination` — `/admin` for a reviewer,
  `/awaiting-approval` for everyone else. The wait screen's "no request" state reads
  the admin list too (only when there is no request, so an applicant never pays for
  it) and gives a reviewer “Open the review queue” instead of “Create an account”.
  A reviewer who _does_ own a business never hits that gate, so the app header shows an
  **Admin** link from 600px up, inside the existing `UserMenu` Suspense boundary.
  **Gates:** `npm run check` 0 errors (2 pre-existing warnings), `npm run test` 191
  passed in 30 files (`tests/unit/admin-destination.test.ts` adds 2), `npm run build`
  exit 0. `npm run secrets:check` and `npm run test:db` were not re-run: no SQL,
  dependency or secret changed.
  **Verified in a browser (local, at 1280px, signed in as `owner@cafe.test`):**
  `/admin` renders with the panel header (Overview, Registrations, Accounts,
  Businesses) and its **Review / Queue / Recent decisions** headings;
  `/awaiting-approval` renders “This account reviews registrations” with an “Open the
  review queue” link and no “Create an account”. The header's Admin link is present in
  the served HTML with the breakpoint class resolving to `display: flex`, but the
  shell's streamed `UserMenu` stayed inside a `[hidden]` streaming container in this
  browser session — the same Suspense stall recorded for earlier phases, since
  corrected to the dev-origin block — so its rendered appearance is unverified. The redirect for a reviewer with **no** business
  was not walked in a browser: the only such account has no known password locally; it
  is covered by the unit test and typecheck.

- **2026-11-24 — Approval can attach to an existing business instead of only creating
  one (decision D4 closed).** `0011_approval_attach_business.sql` replaces
  `approve_signup_request` with a three-argument version whose defaults preserve the old
  one-argument call: no target still creates the business and the owner membership; a
  target creates no business and inserts a `staff` or `viewer` membership instead. An
  existing member keeps their role (`on conflict do nothing`), and a replay returns the
  recorded business. `owner` on an existing business is refused with `22023` — the
  queue does not transfer a tenant's data. Two reads support it:
  `private.normalise_business_name` + `private.match_businesses(name)` suggest
  businesses whose names resemble the applicant's claim after ignoring case,
  punctuation and the words "the"/"and", and `private.get_admin_business(id)` names the
  business an approval landed on. All are SECURITY DEFINER behind the same
  `is_platform_admin()` guard, and the match projection is identity and counts only.
  **Screens:** `/admin/registrations/[id]` now shows a warning block above the approve
  button when candidates exist — each with age, member count and owner email, a
  `staff`/`viewer` select and an attach button — changes the primary button to "Approve
  as a new business anyway", adds a search over every business for a target that did
  not match, and reports the outcome (attached vs created) after the redirect. The
  role is parsed by `approvalSchema`, which also refuses `owner` for a target, and
  failures map to new codes `no-business` and `role`.
  **Gates:** `npm run check` 0 errors (2 pre-existing warnings in
  `src/lib/permissions.ts`), `npm run test` 189 passed in 29 files, `npm run test:db`
  79 passed in 7 files (`tests/db/approval-attach.test.ts` adds 14), `npm run build`
  exit 0, `npm run secrets:check` ok; `npm run db:migrate` applied 1 migration, 12
  tracked.
  **Verified:** as `authenticated`, the database tests prove an attach adds one
  membership and no business, the applicant then sees that business through RLS, a
  replay does not duplicate the membership, the no-target path still creates a business
  with an `owner`, and `owner`/unknown-business/non-admin cases are refused with the
  expected codes and leave the request pending. `match_businesses` finds the same shop
  through case, punctuation and "the", and returns nothing for an unrelated or
  punctuation-only name.
  **Not verified:** no attach was clicked in a browser, and the panel is still undeployed
  (`0011` is hosted-pending with `0009`/`0010`).

- **2026-11-24 — Admin panel Phase 3 built: accounts and businesses, read-only.**
  Migration `0010_admin_lists.sql` adds two more admin-guarded reads.
  `list_accounts(search)` returns every `auth.users` row with its membership — one row
  per business, null business when there is none — plus the registration status;
  `list_businesses(search)` returns each business with active product count, open
  purchase-order count, member count and owner email. Both are SECURITY DEFINER with
  the `0008` guard and granted to `authenticated` only; neither has a write path.
  **Screens:** `/admin/accounts` and `/admin/businesses`, each with a search in the URL
  parsed by `parseAdminSearch`, and links from the overview tiles. The businesses
  screen is deliberately counts-only and has no link into a tenant's catalogue.
  The local auth shim gained `created_at`, because `list_accounts` orders by it and
  hosted Supabase has the column while the shim did not.
  **Gates:** `npm run check` 0 errors (2 pre-existing warnings), `npm run test` 182
  passed in 29 files, `npm run test:db` 65 passed in 6 files, `npm run build` exit 0,
  `npm run secrets:check` ok; `npm run db:migrate` applied 1 migration, 11 tracked.
  **Verified:** `tests/db/admin-panel.test.ts` now also proves the account row carries
  its business, role and registration status, an account with no business comes back
  with nulls, the business counts ignore an archived product (2 of 3), and the
  returned column list is exactly the eight allowed ones — no price, stock or
  catalogue column. Both pages were read as server-rendered HTML with the local demo
  data (“Demo Cafe”, the owner account, the counts) and no error boundary. Clicking
  through them is still unverified for the same browser reason as Phase 2.
  **Not on hosted:** `0010` is local only, like `0009`.

- **2026-11-24 — Admin panel Phase 2 built: overview, queue and decisions.**
  Migration `0009_admin_panel.sql` adds the panel's reads, each a SECURITY DEFINER
  function with the same guard as `0008` (the owner role is the manual path, any
  application role must be on `platform_admins`): `admin_overview()` returns the
  waiting count, new and decided this week, businesses, accounts, how many accounts
  never confirmed, and the five latest decisions; `list_signup_requests(status,
search, limit)` returns waiting rows first and oldest first, filtering by status and
  matching name, email or business; `get_signup_request(id)` returns one row for the
  detail screen. All three are granted to `authenticated` only. The dev auth shim now
  carries `email_confirmed_at` (hosted Supabase already has it) so the never-confirmed
  count works locally.
  **Routes:** `/admin` sits outside the `(app)` group, because a reviewer owns no
  business and that layout's gate would send them to `/awaiting-approval`; a
  signed-in account that is not an admin gets `notFound()`. Overview tiles plus the
  queue; `/admin/registrations` with status filter and search in the URL, parsed by
  `parseRegistrationFilter`; `/admin/registrations/[id]` with the applicant's answers
  and the approve/reject forms, which call `private.approve_signup_request` and
  `private.reject_signup_request` from server actions — no direct update of
  `signup_requests`. A decision failure redirects with a short code (`not-admin`,
  `missing`, `rejected`, `approved`, `invalid`, `failed`) rather than SQL text.
  **Gates:** `npm run check` 0 errors (2 pre-existing warnings in
  `src/lib/permissions.ts`), `npm run test` 180 passed in 29 files, `npm run test:db`
  60 passed in 6 files (`tests/db/admin-panel.test.ts` adds 8), `npm run build` exit 0,
  `npm run secrets:check` ok. `npm run db:migrate` applied 1 migration locally, 10
  tracked.
  **Verified:** made `owner@cafe.test` a local admin (local-only helper), then read the
  server-rendered HTML of `/admin` (contains “Waiting on you” and the empty-queue
  copy) and `/admin/registrations/<id>` with a temporary pending row (contains the
  applicant, the approve button and the reject form, and no error boundary). The
  temporary registration row was deleted afterwards; the local admin row for
  `owner@cafe.test` was left in place so `/admin` stays open at localhost. Neither
  touched hosted.
  **Not verified:** clicking Approve or Reject in a browser. The preview browser never
  applied streamed Suspense content in this dev session — the pre-existing dashboard
  also stayed on “Loading business / Loading page” — so that is an environment fault,
  not the new routes. **Corrected 2026-12-03:** the fault was the dev origin
  (`127.0.0.1` versus `localhost`), not Suspense; on `http://localhost:25000` the same
  session hydrates, and the attach decision was clicked through on 2026-12-03
  (Approve-as-new-business and Reject still were not). **Not on hosted:** `0009` has not been applied to
  Supabase, so `/admin` would fail there until the migration and a deploy ship.

- **2026-11-24 — A second stage link fell back to the Site URL, and the cause is
  isolated to `APP_URL`.** Signing up as `codemen.salman+walk5@gmail.com` through the
  stage form at 09:33:43Z rendered the success state and created an unconfirmed user.
  The delivered link
  (`…/auth/v1/verify?token=pkce_…&type=signup&redirect_to=https://inventory-stage.vercel.app/`)
  again carried the bare origin, although the action asks for `${origin}/auth/confirm`.
  The allowlist was then tested directly rather than inferred: `GET
/auth/v1/verify?token=pkce_deadbeef…&type=signup` with three different `redirect_to`
  values returned `303` to each of them —
  `https://inventory-stage.vercel.app/auth/confirm`,
  `https://inventory-stage.vercel.app/` and
  `http://localhost:25000/auth/confirm` — with `error=otp_expired` in the query only
  because the token was fake. So GoTrue honours all three URLs and the composed email
  never carried ours; the only remaining input is Vercel's `APP_URL`, since the
  deployment is current (`ad7f251`'s rate-limit copy is live) and an unset `APP_URL`
  would have fallen back to the same alias in `x-forwarded-host`. A malformed value —
  no scheme, a stray newline, or a full URL with a path — is enough for GoTrue to
  substitute the Site URL silently instead of failing the sign-up.
  **Changed:** `src/lib/app-origin.ts` (`resolveAppOrigin`) now prefers the request's
  own origin (`x-forwarded-host` + `x-forwarded-proto`), treats `APP_URL` as a
  validated fallback that must parse as a bare http(s) origin, and keeps
  `localhost:25000` on http. `src/app/(auth)/register/actions.ts` calls it instead of
  reading the variable directly. Seven cases in `tests/unit/app-origin.test.ts` cover
  the order, a trimmed trailing slash, a missing scheme, a value carrying a path and a
  non-host `x-forwarded-host`. **Walk completed the documented way:** redeeming the
  same token with `redirect_to=…/auth/confirm` returned
  `303 …/auth/confirm?code=73b7969a-…`; opening that in the same incognito tab (the
  PKCE verifier lives there) exchanged the code, sent the account to
  `/awaiting-approval` showing “In review” for Stage Redirect Check Cafe, and filed a
  `pending` row at 09:37:05Z. `+walk5` is now `confirmed=true` and queued. Gates on the
  change: `npm run check` 0 errors (2 pre-existing warnings in
  `src/lib/permissions.ts`), `npm run test` 171 passed in 28 files, `npm run build`
  exit 0, `npm run secrets:check` ok. Not deployed: the stage still sends the broken
  redirect until `APP_URL` is corrected or this build ships.

- **2026-11-24 — The first platform admin exists, verified from the application's role.**
  `codemen.salman+stkadmin@gmail.com` had no `auth.users` row, and
  `platform_admins.user_id` is a foreign key to it, so the account was created first in
  the Supabase dashboard (no email sent, no `signup_requests` row), then
  `npx tsx local/tmp/make-admin.ts` inserted the admin row at 09:19Z
  (`75078ee3-05c2-4d27-9cd7-61092c74807e`). Verified with `local/tmp/check-admin.ts`,
  which resolves the ids as the owner, switches to `authenticated` and sets
  `request.jwt.claims` to the account's `sub`: `private.is_platform_admin()` returned
  `true` and `has_function_privilege('private.approve_signup_request(uuid)','execute')`
  returned `true`; the same transaction with the walk3 applicant's claim returned
  `false`. With the admin claim, `select … from public.signup_requests` returned the one
  `approved` row rather than only an own row, so the admin-select policy resolves too.
  Until now `platform_admins` was empty, so no application role could approve. No code
  changed, so the gates were not re-run for this entry.

- **2026-11-24 — One registration walked end to end on the stage.** Signing up as
  `codemen.salman+walk3@gmail.com` through `/register` at 08:10Z returned the form's
  success state and created an unconfirmed `auth.users` row; the confirmation email
  arrived (the built-in mailer's hourly allowance had reset), and redeeming its code at
  `/auth/confirm` with the PKCE verifier cookie from the same browser signed the account
  in. The gate sent it to `/awaiting-approval`, which showed “In review” with the
  request date, address and status, and `signup_requests` held one `pending` row
  (08:15Z, “Stage Walkthrough Cafe”). `select private.approve_signup_request('<id>')`
  as the database owner returned `{businessId: 2cad023d-…, businessName: "Stage
Walkthrough Cafe", alreadyApproved: false}` and created the business plus an `owner`
  membership; the awaiting screen then showed “You are approved” and `/` rendered the
  dashboard for that business with its empty states. That path is the owner role, which
  the guard deliberately allows; no application role can approve until
  `platform_admins` has a row. **Found:** the emailed link carried
  `redirect_to=https://inventory-stage.vercel.app/` although the action requests
  `${APP_URL}/auth/confirm`, so Supabase substituted the Site URL. The wildcard entry in place,
  `https://inventory-stage-*.vercel.app/**`, covers preview hosts but cannot match
  `inventory-stage.vercel.app`: `*` matches only non-separator characters (`.` and `/`
  are separators) and the pattern carries a literal `-` before `.vercel.app`, where
  the alias has a `.`. The owner also reports `https://inventory-stage.vercel.app/**`
  as present, which would match, so the remaining candidates are a stale `APP_URL` in
  Vercel (local `.env.local` carries `http://localhost:25000`, and Vercel's copy must
  be the production alias) or an entry that does not match exactly. The retest at
  08:31Z was refused by the hourly mail cap, so the cause is unconfirmed. A real applicant who
  clicks it lands on `/` with an unused `?code=`, is redirected to sign-in, and their
  request row is never written. The walk only completed because the redirect was read
  with `curl -D` and the code redeemed at the right path; the fix is one redirect
  entry in Supabase, recorded in `docs/known-limitations.md`. No code changed, so the
  gates were not re-run for this entry.

- **2026-11-24 — The registration rate-limit message was wrong, and is fixed.** A
  single direct probe of `POST /auth/v1/signup` (publishable key, no retries) returned
  200 and created an unconfirmed user while the register form was still answering "Too
  many attempts just now. Wait a minute and try again." The form was conflating three
  limits behind two codes: Supabase's built-in mailer sends two emails an hour for the
  whole project, so a local attempt spends the stage's allowance; one address may be
  asked again only after 60 seconds; and an IP has its own request limit. Only the
  message separates the first two, which the old code discarded.
  `registerErrorMessage` in `src/lib/signup.ts` now answers each case and adds
  `email_address_not_authorized` — until custom SMTP is connected, the built-in
  service refuses every address outside the organisation's team. The action delegates
  to it instead of matching codes inline. Verified: `npm run check` exit 0,
  `npm run test` 164/164 in 27 files with five new cases (hourly cap vs per-address
  wait, per-network limit, team-only mailer, bad password/address, closed sign-up,
  unknown fallback), `npm run build` exit 0. Recorded in `docs/known-limitations.md`
  and decision D2.

- **2026-11-24 — Supabase's minimum password length is 8.** The owner set it in the
  dashboard, so the server accepts the whole 8–72 range the register form allows.
  Decision D3 in `docs/plans/registration-and-admin.md` is closed. No code changed and
  no request was made with a short password, so the setting itself is reported, not
  probed.

- **2026-11-24 — Migration `0008` applied to hosted Supabase.** `npm run
db:migrate:hosted` switched the transaction pooler URL to session mode (5432),
  skipped the development auth shim, and printed `applied 1 migration(s), 9 tracked in
total`. Read-only post-checks on the hosted project: `signup_requests` and
  `platform_admins` exist with `relrowsecurity` true; `private.is_platform_admin`,
  `private.approve_signup_request` and `private.reject_signup_request` exist as
  SECURITY DEFINER; the four policies (`signup_requests_select`, `_insert`, `_update`,
  `platform_admins_select`) are present; 9 migrations tracked. Pre-flight counts of the
  existing data were not taken. Nothing was inserted: `platform_admins` is still empty,
  so no application role can approve until the first admin is named, and the deployed
  stage has not been exercised against the new tables — that waits for the real-inbox
  walk.

- **2026-11-24 — Registration with manual approval (uncommitted).**
  `/register` collects a name, business name, type, email and password; Supabase Auth
  sends the confirmation link, `/auth/confirm` accepts either a PKCE `code` or a
  `token_hash` (so the default templates work unchanged), and the confirmed account
  files a `signup_requests` row from its metadata. `0008_signup_requests.sql` adds
  `signup_requests` and `platform_admins`, RLS that lets an applicant file and read
  only their own pending row, `private.is_platform_admin()`, and
  `private.approve_signup_request` / `private.reject_signup_request`: approval creates
  the business and the owner membership in one transaction, refuses a rejected
  request, and is idempotent. `(app)/layout.tsx` now requires a business, so a
  signed-in account with no membership is sent to `/awaiting-approval`, which states
  pending, rejected, approved or no-request and offers sign out. The proxy allowlists
  `/register` and `/auth/confirm` while signed out and sends a signed-in visitor away
  from `/register`. The admin panel is a sketch only
  (`local/prototypes/registration/registration.html`: overview with the queue and a
  stall funnel, registrations with filter/search/detail and working approve/reject,
  accounts, businesses) with the phased plan in
  `docs/plans/registration-and-admin.md`; SSO is assessed there too. Verified:
  `npm run test:db` 52/52 in 5 files against the local Postgres, including 8 new
  boundary tests (an applicant cannot approve themselves, read another request, or
  call the function; a non-admin is refused with 42501; approval creates one business
  and one owner and is idempotent; a rejected request cannot be approved).
  `npm run test` 159/159 in 27 files, including the new schema and metadata tests.
  `npm run check` exit 0 with the same 2 pre-existing warnings in
  `src/lib/permissions.ts`, `npm run build` exit 0, `npm run secrets:check` ok.
  **Not verified:** no confirmation email was opened, so the inbox round trip, a real
  registration against the hosted project, and `/awaiting-approval` for a real
  unapproved account were not exercised; `0008` was applied locally only at the time
  of writing (hosted on 2026-11-24, see above); the five files' format was fixed with
  Prettier before the gate run.

- **2026-11-24 — Sign-in plan was superseded by registration.** The earlier plan and
  its three prototypes were removed: the request was registration, not sign-in. The
  password-reset requirement it covered is still open and is recorded in
  `docs/plans/registration-and-admin.md` §1; `/auth/confirm` already accepts a
  recovery token.

- **2026-11-24 — Sign-in plan and three prototypes (no production code touched).**
  `docs/plans/sign-in.md` records what the sign-in screen already does against the
  architecture's auth requirements, the nine gaps with their file evidence
  (password reset is the only required one that is missing), the scope, four
  phases with acceptance criteria, the rules the work must not break, and the four
  decisions that block it. Three interactive directions are in
  `local/prototypes/sign-in/` (`index.html`, Directions A–C) with the notices,
  error, pending and reset states and the demo account `owner@cafe.test`.
  Two findings are worth carrying: `src/proxy.ts` allows only `/sign-in` while
  signed out, so a reset route added without an allowlist entry bounces back to
  sign-in; and the recovery exchange needs `token_hash` plus a Recovery email
  template change in the Supabase dashboard, which is an owner action. The
  prototypes were not reviewed by anyone yet and the reset flow in them is a
  screen sketch, not a working flow. No source changed, so the gates are
  unaffected; they were re-run with this documentation in place.

- **2026-11-24 — The phone's detail sheet slides out the way the More sheet does.**
  Closing a row used to remove the panel from the grid in the frame it happened,
  so the sheet rose on open and vanished on close. `PanelGrid` now keeps the panel
  mounted for the sheet's 220ms and removes it after that; `DetailPanel` reads
  `open` from the same URL, so a panel on its way out renders the closed state —
  `translate-y-[105%]` transitioned on the More sheet's `cubic-bezier(.25,.1,.25,1)`
  with the scrim fading over 180ms — and is `inert` plus `aria-hidden` from the
  first closed frame, so it is only on screen for the motion. Focus returns to the
  row when the panel closes rather than when it unmounts, because an inert sheet
  cannot hold focus. Above 900px nothing changed: the column has no exit and still
  leaves at once. `useCompact` moved to `src/components/use-compact.ts` so the grid
  and the panel read the same breakpoint. Verified in jsdom: the closed sheet stays
  mounted, inert, `aria-hidden` and translated, focus is back on the `/inventory?product=p1`
  row, the scroll lock is released, and the sheet is gone after 260ms; above 900px
  it is gone in the frame that closes it. The built stylesheet was checked for the
  closed `translate`, the `translate` transition property and the 220ms duration;
  the movement was **not** sampled frame by frame in a browser, and no real-device
  run was made. Gates: `npm run check` exit 0 (0 errors, the same 2 pre-existing
  warnings in `src/lib/permissions.ts`), `npm run test` 153/153 in 26 files,
  `npm run build` exit 0, and `npm run secrets:check` ok. Decision: DF5 in
  `docs/decisions/0011-mobile-detail-panel.md`.

- **2026-11-23 — The phone's detail panel is the chosen sheet.** Below 900px an
  open row is now the prototype's 86% bottom sheet with a pinned head, a
  scrolling body and pinned actions; from 900px up the panel is the same sticky
  column it was, because one DOM tree serves both (`min-[900px]:` resets).
  `PanelFrame` (`src/components/panel-frame.tsx`) owns the three regions and all
  four panels use it: products, suppliers and inventory moved Edit/Archive or
  "Open in catalogue" into the footer, purchase orders kept their actions and
  receive form in the body (a pinned receive footer is deferred). The dialog
  semantics — `role="dialog"`, `aria-modal`, the Tab trap, Escape and the scroll
  lock — apply only where the sheet is (`useCompact`, `(max-width: 899px)` read
  through `useSyncExternalStore`), so the desktop column stays a region. Focus is
  captured before the sheet takes it and restored to the row when the panel
  unmounts. The sheet covers the tab bar, reversing the consequence recorded in
  `0009`, and rises on open with a 220ms `sheet-up` keyframe; it has no exit
  animation, because closing replaces the row out of the URL and unmounts it.
  Measured with `local/prototypes/mobile/measure-panel.ts` on the dev server: at
  390×844 the stock sheet spans 304–844 with `max-height` 725.84px, focus inside,
  both scroll locks on, and `elementFromPoint` at the bar's centre lands inside
  the dialog; at 390×520 the body holds 405px in 312px and scrolling it to 93
  leaves the head at 86–147 and the footer at 459–520; Escape clears `?product=`,
  removes the sheet and returns focus to the row link; at 1280×900 the panel is
  `position: sticky`, 360px wide at left 888, with no dialog role and no scrim.
  `tests/unit/detail-panel.test.ts` covers the compact dialog, Escape with focus
  return and the wide column. Gates: `npm run check` exit 0 (0 errors, the same 2
  pre-existing warnings in `src/lib/permissions.ts`), `npm run test` 152/152 in 26
  files, `npm run build` exit 0, and `npm run secrets:check` ok. Decision in
  `docs/decisions/0011-mobile-detail-panel.md`.

- **2026-11-23 — The phone's lists are cards.** Products, inventory, suppliers and
  purchase orders rendered their tables at every width; the tables are 620–760px
  wide inside a 374px content column, so a phone saw four or six columns worth of
  horizontal scroll and the status — the reason to look — furthest right. Below
  600px each record is now the chosen card (`src/components/list-card.tsx`): the
  whole card is the panel link, with the record's name (or order number), its SKU
  and category (or contact, or supplier and expected date), a tinted status chip and
  one row of labelled figures. Status chips reuse the dot-and-word labels' tones
  (`StatusChip`, `OrderStatusChip`), so colour is still never the only signal; the
  inventory card colours on-hand `out`/`low`. The table is unchanged from 600px up.
  Measured on the dev server at 390×844: 50 product cards, 374px wide and 85px
  tall, `docWidth` 374 (no horizontal overflow); the real table reports
  `display: none`, and at 1280 the table is `block` at 1262px with the cards
  `display: none`. Suppliers: 9 cards; orders: 2 cards with supplier, expected
  date, lines, value and received progress. A low-stock card shows `--warning-soft`
  behind the chip and `--warning` on its on-hand figure. The open record's card
  takes `--accent-soft` with an accent border and the panel opens, as before.
  The route-level skeletons now draw four cards below 600px instead of a 680px
  table (302px reserved), and the busy swap hides the cards and shows their
  skeleton, measured by setting `data-busy` on the results region.
  Gates: `npm run check` exit 0 (0 errors, the same 2 pre-existing warnings in
  `src/lib/permissions.ts`), `npm run test` 138/138 in 24 files,
  `npm run build` exit 0, `npm run secrets:check` ok.

- **2026-11-23 — Paging no longer reopens a closed detail panel.** The product and
  inventory screens build every link through `hrefFor`, which carried the open
  row, so the pager's Next and Previous hrefs held `product` as well. Closing a
  panel only rewrites the client URL through the History API, which leaves the
  server-rendered pager untouched; paging then navigated to a URL that still
  named the row, and the panel opened again. Both screens now give the pager
  `listHrefFor`, which drops `product`, `new`, `edit` and `saved` and keeps the
  search, category, status, sort and page. Verified against the running dev
  server: with a product open, `/products?product=…` renders
  `/products?page=2` for Next and `/products?page=2&product=…` renders
  `/products?page=1` for Previous, and `/inventory?product=…` renders
  `/inventory?page=2`. Gates after the change: `npm run check` exit 0 (0 errors,
  the same 2 pre-existing warnings in `src/lib/permissions.ts`),
  `npm run test` 138/138 in 24 files, `npm run build` exit 0,
  `npm run secrets:check` ok.

- **2026-11-23 — The detail panel holds the right column again.** On the wide
  split view the panel was placed with `order-last`, which made it the third
  auto-placed grid item: the table took row 1 column 1, the pagination row 1
  column 2 and the panel row 2 column 1, so the pager sat beside the table and
  the panel below it. `DetailPanel` is now placed with
  `min-[900px]:col-start-2 min-[900px]:row-start-1`, so the panel takes the
  360px column and the table and pager stack in the list column. Measured at
  1280×900 with a product open: tracks 891px/360px, the panel at the table's top
  spanning 903–1263, the table 1–890, and the pager directly below the table at
  3111 against a table bottom of 3098. The dev server's streamed Suspense
  boundaries did not hydrate in this browser session, so that measurement ran on
  the server-rendered markup with the hidden wrapper removed; the change is CSS
  placement only. Gates: `npm run check` exit 0 (0 errors, the same 2 pre-existing
  warnings in `src/lib/permissions.ts`), `npm run test` 138/138 in 24 files,
  `npm run build` exit 0, `npm run secrets:check` ok.

- **2026-11-23 — An open detail panel no longer covers the phone's tab bar.**
  `DetailPanel`'s overlay was `z-40`, the bar's own layer, and renders after it,
  so on a phone every open row painted over the bar and its three destinations
  plus More could not be tapped. The overlay is now `z-30` and stops at
  `bottom-[calc(56px_+_env(safe-area-inset-bottom))]` below 600px; from 600px it
  still runs to the bottom edge beside the rail. Verified on the running dev
  server at 390×844 with an open product: the panel spans 52–788 and the bar
  788–844, `elementFromPoint` at the bar's centre returned the Stock link
  (`/inventory`), clicking it navigated from `/products?product=…` to
  `/inventory`, and the panel's 735px viewport fits its content. Gates:
  `npm run check` exit 0 (0 errors, the same 2 pre-existing warnings in
  `src/lib/permissions.ts`), `npm run test` 138/138 in 24 files, `npm run build`
  exit 0, `npm run secrets:check` ok.

- **2026-11-23 — The phone's filters became search plus a sheet.** Below 600px
  `MobileFilters` keeps the search field on its own row, moves category, sort,
  stock status, order status and include-archived into a Filters sheet with Clear
  and Apply filters, and shows each active sheet filter as a chip that links to
  the view without it; the Filters button carries the count. From 600px up the
  inline bar is unchanged — the field markup is written once per screen and
  rendered in both forms, with `min-[600px]:contents` keeping it inline in the bar.
  The sheet shares `useModalSheet` with the More sheet (focus in without scrolling,
  Tab trap, Escape, scroll lock, 220ms `ease` slide, 180ms scrim) but does not
  inert the page, because it sits inside the form it submits.
  Measured on the dev server at 390×844: the bar is 366×44 with a 298×44 search
  field, and the first product card starts at 188px instead of below a three-row
  bar; the sheet is 347px tall and slides from `top: 861` to `497` with the
  overlay's `scrollTop` at 0, focus lands inside it and both scroll locks are on;
  applying Bakery pushes `/products?cat=…&sort=name`, leaves one chip
  ("Category: Bakery" → `/products`), shows a count of 1, hides the sheet
  (`aria-hidden="true"`) and returns focus to the Filters button; removing the
  chip returns to `/products` with no chips. At 1280 the inline bar renders with
  its search field and the phone form is `display: none`. The first cut left the
  controls showing what had been picked: after a chip removed the category the
  sheet still showed it, and Clear left the cleared term in the search field, so
  Apply would have re-submitted both. Each screen's field wrapper is now keyed by
  the URL's values and the search box follows the URL's term; re-measured with
  `local/prototypes/mobile/measure-filter-staleness.ts` — chip removal leaves
  `cat` empty with no `cat` in the URL, Clear leaves an empty search box, Back
  restores both. Gates: `npm run check`
  exit 0 (0 errors, the same 2 pre-existing warnings in `src/lib/permissions.ts`),
  `npm run test` 147/147 in 25 files, `npm run build` exit 0, and
  `npm run secrets:check` ok. Decision in `docs/decisions/0010-mobile-filters.md`.

- **2026-11-23 — The More sheet slides in and out instead of appearing.** The
  sheet's overlay now stays mounted and `moreOpen` moves the sheet from
  `translateY(105%)` to `0` over 220ms while the scrim fades over 180ms, so
  closing animates the same way opening does (the prototype's timings). A
  mounted closed sheet is `inert` and `aria-hidden`, so it keeps the modal
  behaviour the previous slice gave it, and `motion-reduce:transition-none`
  drops the movement under `prefers-reduced-motion`. `tests/unit/app-nav.test.ts`
  now asserts the closed state through those attributes rather than the sheet's
  absence from the DOM. Sampled in Chromium at 390×844 with
  `local/prototypes/mobile/measure-more-motion.ts`: the sheet's `translate` runs
  105% → 0 and back over ~220ms each way on the CSS `ease` curve, and the
  scrim's opacity moves with it. Closed, the overlay reads `translate: 0px 105%`,
  `aria-hidden="true"`, `inert` and `pointer-events: none`, and a tap at the
  bottom of the screen still lands on the tab bar; under
  `prefers-reduced-motion: reduce` the transition property is `none` and no
  sampled frame moves. Two attempts hid the real cause. Tailwind's `ease-out`
  covered a quarter of the 286px travel in its first painted frame, so the curve
  became the prototype's `ease`; opening still did not rise, because the
  overlay's `overflow: hidden` is a scroll container and focusing the off-screen
  dialog scrolled it 287px to reveal it — the overlay's scroll offset then
  tracked the slide frame for frame and held the sheet at its settled position.
  The overlay is now `overflow-clip` (no scroll container) and focus uses
  `preventScroll`. Measured with `local/prototypes/mobile/probe-more-visual.ts`:
  opening runs the sheet's `rect.top` 858 → 571 over 220ms on `ease` with the
  overlay's `scrollTop` at 0 throughout, and closing runs it back to 858 over the
  same 220ms, so the two directions mirror each other. Gates: `npm run check` exit 0
  (0 errors, the same 2 pre-existing warnings in `src/lib/permissions.ts`),
  `npm run test` 138/138 in 24 files, `npm run build` exit 0, and
  `npm run secrets:check` ok.

- **2026-11-23 — The More sheet became modal, and the phone nav got tests.**
  Opening the sheet now marks the content column (`#app-content`, set by
  `AppShell`) and both the rail and the bottom bar `inert`, and locks `html` and
  `body` overflow, so the page behind it leaves the tab order and stops
  scrolling instead of only being covered by the scrim. Closing returns focus to
  the More button from an effect, after the bar's `inert` is lifted — an inert
  element cannot take focus. Following a section link closes the sheet without
  pulling focus back, since the screen is changing. `tests/unit/app-nav.test.ts`
  covers the three tabs and their hrefs, the active tab (including a panel URL),
  More marked current on a sheet section, the modal state (dialog attributes,
  `inert` on page/rail/bar, both scroll locks), Escape and both close controls
  with focus return, the Tab trap at both ends, and a section link that closes
  the sheet. Gates: `npm run check` exit 0, `npm run test` 138/138 in 24 files,
  `npm run build` exit 0, `npm run secrets:check` ok.

- **2026-11-23 — The phone gets bottom tabs, and the wordmark moves into the
  header.** Below 600px `AppNav` renders a fixed bottom bar on the rail colour
  with Dashboard, Products, Stock and More; the other four screens open in a modal
  More sheet. The header carries the “Stk” wordmark as the home link, and `main`
  reserves 76px plus the safe-area inset so the pager is never under the bar. The
  detail panel's overlay now paints above the bar instead of ending behind it.
  Verified on the running dev server with
  `npx tsx local/prototypes/mobile/measure-impl.ts`: at 390×844 the bar spans
  788–844 (56px) on `rgb(15, 23, 42)` with four tabs 94px wide and 52px tall, none
  off-screen, the current tab marked on `/products`, the wordmark 44px tall in the
  52px header, `main` padding 76px, and no document overflow; scrolled to the
  bottom of `/products` the last row ends at 711px and the pager at 768px against
  a bar top of 788px; an open product panel runs to 844px and covers the bar; the
  More sheet lists Suppliers, Purchase orders, Reports and Settings, closes on
  Escape with focus back on its button, and following Reports closes it and marks
  More current; at 1280×900 the rail is the only primary nav (left 0, top 52), the
  header wordmark is hidden and `main` padding is 20px. Gates on the branch:
  `npm run check` exit 0 (0 errors, the same 2 pre-existing warnings in
  `src/lib/permissions.ts`), `npm run test` 131/131 in 23 files, `npm run build`
  exit 0 (13 routes plus the proxy), `npm run secrets:check` ok. Decision and
  contrast numbers in `docs/decisions/0009-mobile-navigation.md`. Card lists,
  the filter sheet and the pinned detail sheet remain unimplemented.
- **2026-11-23 — The business switch redirects to the dashboard and shows the top
  bar.** `selectBusiness` ends with `redirect("/")` after setting the cookie and
  revalidating the layout, so a switch can no longer leave the previous business's
  URL in place: its filters, page number and open panel described rows of the
  business being left, and a foreign panel id resolved to a "not in this business"
  panel. `BusinessSwitcher` renders `RouteProgress active={pending}`, the same 3px
  bar a link click paints, because the redirect is a route change that the screen
  being left cannot otherwise acknowledge. Measured with
  `local/perf/business-switch-probe.ts` (2 runs per start, both directions, signed
  in, `next dev` on :25000, 1280×900, first and last frame each signal appears):
  from `/products` the bar painted at 16 and 23 ms and stayed until 156 and 274 ms;
  the path became `/` at 197 and 323 ms with the header badge and dashboard heading
  (Demo Retail / Demo Cafe) committing in the same frame; from `/` — already home —
  the bar painted at 18 ms and the data committed at 192/164 ms without a path
  change, so a switch on the dashboard still refreshes it. 0 document requests in
  every run, and each switch made a single request, the server action POST to the
  current URL, from which the dashboard committed; no second fetch was observed. The
  bar ends 37–49 ms before the new screen commits, because the transition ends with
  the action, not with the navigation it starts. The bar is `aria-hidden`, so the
  selector also names the destination in a polite `role="status"` — "Switching to
  Demo Retail" — first seen at 9–22 ms across runs and cleared when the
  transition ends; that is the only screen-reader signal before the dashboard
  commits. Gates: `npm run check` 0 errors
  (2 pre-existing `_role`/`_action` warnings), `npm run test` 131/131 across 23
  files, `npm run build` clean, `secrets:check ok`. Not committed; not reviewed at
  other widths, on a throttled connection or in a production build.
- **2026-11-23 — Clear reports to the region, and all four lists swap rows.** The
  filter bar's Clear now renders `LinkBusy`, so a Clear navigation flips the same
  `data-busy` flag Apply's transition does and the table swaps its body. Suppliers
  and purchase orders gained the region and matching skeleton bodies in their
  tables, which were previously one body outside any `ResultsBusy`. Measured with
  `local/perf/filter-submit-probe.ts` (2 runs per case, signed in, `next dev` on
  :25000, 1280×900, first frame each signal appears): products Apply
  `data-busy`/skeleton 118 → 130 ms, Clear 98 ms bar only → 100 ms bar plus
  busy/skeleton 113 ms; inventory Apply 97 → 116 ms, Clear 103 → 77 ms bar plus
  94 ms busy/skeleton; suppliers Apply "Applying…" only at 82 ms → 92 ms plus
  111 ms busy/skeleton, Clear 71 ms bar → 81 ms plus 99 ms; purchase orders Apply
  "Applying…" only at 111 ms → 85 ms plus 104 ms busy/skeleton, Clear 92 → 76 ms
  plus 90 ms. All eight cases made 0 document requests (one RSC fetch for Apply,
  two for Clear), and the skeleton bodies are `display: none` until
  `[data-busy="true"]`, so they cost nothing when idle. Verified: `npm run check`
  0 errors (the 2 pre-existing `_role`/`_action` warnings), `npm run test` 131/131
  across 23 files (one new filter-form test: Clear flips the region busy), `npm run
build` clean. Not verified: throttled or production timings, the skeletons at
  other widths, and a viewer's five-column order table.
- **2026-11-23 — Filter Apply swaps in the skeleton rows; reports Apply is a
  transition.** The filter bar sat above `ResultsBusy` on products and inventory, so
  `TransitionBusy` reported to no region and an Apply left the old rows on screen;
  both bars now render inside the region. `ReportFilters` now uses `FilterForm`
  instead of a native GET submit, with a new `clearHref` prop so its Clear keeps
  `?report=` while the form's action stays `/reports`. Same browser probe
  (`local/perf/filter-submit-probe.ts`, signed in, `next dev` on :25000, 1280×900):
  inventory Apply before — no bar, no `data-busy`, no skeleton, "Applying…" at
  69 ms, 1 RSC fetch and 0 document requests; after — `data-busy` and the skeleton
  rows at 84 ms, "Updating results" announced, still 1 fetch and 0 document
  requests. Reports Apply before — 1 document request and 0 fetches, no "Applying…"
  label; after — 0 document requests, 1 RSC fetch, "Applying…" and `aria-busy` at
  61 ms. Inventory Clear is unchanged (bar at 65 ms, no skeleton, because a link
  reports nothing to the region). Suppliers and purchase orders are unchanged too:
  those pages have no `ResultsBusy` and their tables render no skeleton body, so
  Apply still shows only the button state and its sr-only announcement. Verified:
  `npm run check` 0 errors (the 2 pre-existing `_role`/`_action` warnings), `npm run
test` 130/130 across 23 files, `npm run build` clean. Not verified: throttled or
  production timings, and the layout consequence of wrapping the filter bar and the
  grid in one region (12 px between them instead of 16 px) has not been reviewed at
  any width.
- **2026-11-23 — `PendingLink` applied to the remaining route-changing links.**
  Every plain `<Link>` that starts a route change now uses `PendingLink`: the four
  list empty states ("Open products" and "Clear filters" on inventory, products,
  suppliers and purchase orders), the dashboard's empty-state "Open products", the
  reports tabs, the reports Clear filter, `EmptyReport`, `SectionPlaceholder`, the
  two 404 links, the panels' cross-links ("Open in catalogue", a supplier's
  products) and the filter bars' Clear. Left alone deliberately: `PanelLink` (opens
  a panel without a route navigation), `Pagination` (its own pending label plus the
  table's skeleton rows) and the filter _apply_ path (a `router.push` transition
  already reported to the results region). Verified: `npm run check` 0 errors (the
  2 pre-existing `_role`/`_action` warnings), `npm run test` 130/130 across 23 files
  (unchanged — the wrapper's own tests cover the behaviour), `npm run build` clean,
  `secrets:check ok`, and a browser probe (`local/perf/pending-link-probe.ts`, 3
  runs per case, signed in, `next dev` on :25000, 1280×900) saw the bar on 3 of 3
  runs for a reports tab (median 65 ms), the products empty state (median 74 ms)
  and the inventory empty state (median 73 ms). Not measured: a production build
  or a throttled connection, and the 404, the panel cross-links and the settings
  placeholders were not clicked in a browser.
- **2026-11-23 — One pending indicator for any link; dashboard links use it.**
  `LinkPending` (`src/components/link-pending.tsx`) holds the signal that
  `useLinkStatus` drives — the viewport `RouteProgress` bar, the rail's corner dot,
  or both — and `PendingLink` (`src/components/pending-link.tsx`) is a `<Link>` that
  renders it inside itself, so a Server Component can opt a link in without moving
  that screen to the client. `NavPending` now delegates to `LinkPending`, so there
  is one implementation. The dashboard's inventory links use `PendingLink`: both
  "Open inventory" headings, "See the rest in inventory", the per-row links
  (`/inventory?product=…`), and the stat tiles — the five tiles share one `Stat`
  component, so all five gain the bar, not only the two that point at inventory.
  Re-ran the same browser probe (3 runs per case, signed in, `next dev` on :25000,
  1280×900): the dashboard bar now paints 55–73 ms after the click (medians 72 for
  "Open inventory" and 62 for the "Stock value" tile) against 63–77 ms (median 74)
  for the rail; both still show the skeleton at 128–175 ms and the final screen at
  450–488 ms, so the added feedback costs nothing measurable. Verified: `npm run
check` 0 errors (the 2 pre-existing `_role`/`_action` warnings), `npm run test`
  130/130 across 23 files (4 new `pending-link` tests: a real anchor with its href
  and caller class, the bar while pending, the dot when asked, and the signal gone
  when settled), `npm run build` clean with the same dynamic routes and proxy,
  `secrets:check ok`. Not measured: a production build, a throttled profile, widths
  below 1280 px, and whether the bar reads well on the dashboard tiles at those
  widths.
- **2026-11-23 — Navigation feedback observed in a browser; dashboard links have
  none.** Signed in as the linked local account and drove a headless Chromium probe
  (`local/perf/nav-pending-probe.ts`; 3 runs per case; 1280×900; `next dev` on
  :25000; the DOM sampled every animation frame from the click until the Inventory
  heading existed). Rail link to `/inventory`: the `RouteProgress` bar and the
  pending dot painted 64–75 ms after the click (median 67), the inventory
  `loading.tsx` skeleton at 136–338 ms (median 165), the header and filter bar at
  457–666 ms (median 483). Dashboard "Open inventory" and the "Stock value" card:
  no bar and no dot at any point, the same skeleton at 129–281 ms (median 130),
  content at 446–603 ms (median 451). The skeleton, its `role="status"` "Loading
  inventory" announcement and the final screen are therefore identical from either
  entry point; only the acknowledgement before the first bytes differs. Not
  measured: a production build (dev disables viewport prefetching, so dev
  overstates the wait), a throttled profile, or widths below 1280 px.
- **2026-11-23 — Stage 3 item 3: one auth check per navigation.** The page's
  `getSessionUser()` no longer calls `supabase.auth.getUser()`: `src/proxy.ts`
  forwards the identity it verified as `x-verified-user-id` (and a percent-encoded
  `x-verified-user-email` when the session has one), and `src/lib/session.ts` reads
  those headers through Zod in `src/lib/verified-session.ts`. The email is
  percent-encoded because a header value must be ASCII; Zod validates the id as a
  UUID (it grants access) but not the email, since `z.email()` rejects valid
  addresses like `josé@example.com` and a rejected email would sign that user out.
  Cookies refreshed by the `getUser()` fallback are collected and replayed onto the
  response that carries the headers, so the browser still stores the new session.
  Measured in one session — same driver, old code stashed then restored, 40
  signed-in `/products` navigations per window, `NAV_TIMING=1` dev server on
  Windows against Docker Postgres: before, `proxy.claims` 1.3 ms p50 / 1.8 p95 and
  `session.auth` **40 samples**, 53.8 p50 / 116.1 p95; after, `proxy.claims` 1.3 p50
  / 2.0 p95 and `session.auth` **0 samples**. `proxy.auth` 0 in both windows, tenant
  transactions still 2 per page, `tenant.setup` 5.0 p50 / 8.8 p95. Client wall clock
  is not claimed as a delta: full-document fetches measured 566.5–621.2 ms p50 with
  a spread wider than the change. End-to-end checks with a real signed-in session:
  `/products` 200 for all 40 navigations, list and account email both rendered; the
  panel route handler answered 200 `private, no-store` with product data; the CSV
  export answered 200 `text/csv`; a signed-out panel request still got 307 to
  `/sign-in`. Verified: `npm run check` 0 errors (2 pre-existing warnings), unit
  **123/123** in 22 files, build clean with `ƒ Proxy (Middleware)` present,
  `secrets:check ok`.

  Token refresh, proven end to end later on 2026-11-23: a signed-in browser's
  stored session cookie was rewritten so both the access token's `exp` and the
  cookie's `expires_at` were in the past, then `/products` was loaded. The
  navigation request carried that expired cookie, answered 200 with the list and
  the account email rendered, and returned `Set-Cookie` for the auth cookie; the
  stored session then held a different access token (new `exp` an hour out) and a
  different refresh token, and a second navigation reused it without refreshing
  again — 8/8 checks in `local/perf/prove-refresh.mjs` (untracked). The refresh
  happens while `getClaims()` loads the expired session, before local
  verification; `getUser()` remains the fallback when local verification cannot
  decide. Covered by a unit test that a `getUser()` refresh's cookies reach both
  the forwarded request and the response.

  The rejected half, same session: replacing that expired cookie's refresh token
  with a value Supabase refuses made `/products` answer 307 to
  `/sign-in?next=%2Fproducts` with no `Set-Cookie`; the sign-in page answered 200
  and carried the dead cookie's `Max-Age=0` deletion, so the browser dropped it, a
  second `/products` visit redirected with no refresh attempt left (110 ms), and
  signing in again worked — 5/5 checks in
  `local/perf/prove-refresh-rejected.mjs` (untracked). Covered by tests for the
  redirect when both verification paths fail and for the deletion reaching the
  response on the signed-out sign-in pass-through.

- **2026-11-22 — Stage 3 item 2: the proxy verifies locally (`bb6dcea`).**
  `src/proxy.ts` now calls `supabase.auth.getClaims()`, which checks the access
  token's signature against the project's published ES256 JWKS, and only falls back
  to `getUser()` when local verification cannot decide — no cookie, an expired token,
  a failed signature. That fallback is also what refreshes the session and writes new
  cookies, so token refresh still happens; it just no longer runs on every request.
  Re-measured with the same protocol (fresh marker, 40 signed-in navigations in two
  batches of 20): `proxy.claims` p50 **3.1 ms**, p95 **11.2 ms**, max 53.8, and
  **zero `proxy.auth` samples** in the window — the round trip is not happening, and
  if the SDK had fallen back internally the number would have looked like the old
  89 ms, not 3 ms. Against the recorded baseline that is 89.3 → 3.1 ms p50 and
  623.0 → 11.2 ms p95 for the proxy layer. `session.auth` (the page's own
  `getSessionUser()`) was unchanged in code and measured 159.9 ms p50 / 593.7 p95 in
  this window, so it is now the only Auth round trip in a navigation and dominates
  it. Client wall clock: p50 219.3 / 224.4, p95 684.3 / 794.9 — inside the spread of
  earlier runs, so no end-to-end change is claimed even though the proxy layer
  improved by ~85 ms at p50; the page-side call happens to have been slower in this
  window. Tenant numbers were noisier this run (`tenant.setup` 7.9 p50 / 99.7 p95 vs
  4.8 / 11.6 last time) with the same code and 2 transactions per page, which is
  why only per-layer deltas are claimed. Trade-off recorded in
  `docs/known-limitations.md`: a session revoked server-side stays usable until its
  access token expires, because local verification cannot see revocation. Verified:
  `npm run check` 0 errors (2 pre-existing warnings), unit 103/103, `test:db` 44/44
  (the proxy change does not alter RLS), build clean, `secrets:check ok`.
- **2026-11-22 — Panel endpoints on one transaction; `getClaims` prerequisite confirmed (`66d8979`).**
  The product, supplier and order panel endpoints loaded several things per open and
  each read took its own transaction. Each now calls one function that reads inside a
  single transaction (`getProductPanel`, `getSupplierPanel`, `getOrderPanel`), with the
  per-function wrappers taking an optional client; the inventory panel already read
  its item and its movements in one function, so it was left as it was. The order
  panel's "is this still a draft" decision moved into `getOrderPanel`, because it sits
  between the two reads it depends on. Re-measured with `NAV_TIMING=1` against 20 panel
  opens (five per endpoint, warm server, one real row each): `proxy.auth` p50 45.2 /
  p95 60.4, `session.auth` p50 47.2 / p95 62.7, `tenant.setup` p50 0.9 / p95 1.5,
  `tenant.work` p50 1.5 / p95 4.5, `tenant.commit` p50 0.6 / p95 0.8, and **2 tenant
  transactions per panel, every time** (the membership read the shell shares, then the
  panel's own). Client wall clock: p50 125.1 ms, p95 146.4 ms, all 200. Before this
  change the same opens took 3 (suppliers, orders) or 4 (products) transactions by
  inspection of the code, not by measurement.
  `getClaims` prerequisite, checked rather than assumed: the project publishes
  `/auth/v1/.well-known/jwks.json` (HTTP 200, `application/json`, one `EC` key,
  `alg: ES256`, kid starting `00efa8a1`), and the session's access token header is
  `alg: ES256` with the same kid — so tokens are genuinely asymmetric and
  `getClaims()` can verify locally instead of calling Supabase. Only the token header
  was decoded to establish that; the token itself was not read out or logged. The
  probe lives in `local/perf/check-jwks.ts` (untracked). Verified: `npm run check` 0
  errors (2 pre-existing warnings), unit 103/103, `test:db` 44/44, build clean with
  the three panel routes still dynamic, `secrets:check ok`. Not checked by hand in a
  browser; the measurement drove fetches from the signed-in tab.
- **2026-11-22 — Stage 3 item 4: one transaction per page, opened in one round trip (`b8bff2a`).**
  The products, inventory and purchase-orders pages each took a connection per
  read. Each page now calls one function that reads everything inside a single
  transaction (`getProductsPage`, `getInventoryPage`, `getPurchaseOrdersPage`), and
  the per-function wrappers take an optional client so a panel or a server action
  still works on its own. Opening a transaction is now one statement —
  `begin; set local role authenticated; select set_config('request.jwt.claims', …)` —
  instead of three round trips, with the claims inlined after the user id is checked
  against a UUID pattern (a parameter cannot be used in a multi-statement simple
  query, and a validated UUID cannot carry a quote). Re-measured with the same
  protocol as the baseline (fresh marker, 40 signed-in navigations, two batches of
  20):

  | layer            | before p50 / p95 | after p50 / p95 |
  | ---------------- | ---------------- | --------------- |
  | `tenant.connect` | 2.5 / 21.8       | 1.5 / 3.1       |
  | `tenant.setup`   | 15.2 / 111.8     | 4.8 / 11.6      |
  | `tenant.work`    | 5.6 / 100.3      | 3.9 / 110.7     |
  | `tenant.commit`  | 1.3 / 76.3       | 1.0 / 7.9       |
  | `proxy.auth`     | 89.3 / 623.0     | 53.8 / 432.0    |
  | `session.auth`   | 92.9 / 510.4     | 66.3 / 440.2    |

  Tenant transactions per page: p50 3 → 2 (range 1–3); the second is the shell's
  membership read (`getActiveBusiness`, React-cached and shared with the page).
  Client wall clock, same navigations: p50 333.9 / 213.2 before, 199.7 / 229.1
  after; p95 884.5 / 910.7 before, 938.9 / 796.8 after. Reading: the database's
  share of a page fell from roughly 69 ms to 22 ms at p50, and its tail from 112 ms
  to 11.6 ms per transaction setup; the auth rows moved without any code change on
  that path, so that difference is run-to-run noise, not an improvement. End-to-end
  p50/p95 sit inside the same noise, which is what a ~50 ms saving against a ~90 ms
  auth cost predicts. The report script's per-navigation total is gone (`f24f453`)
  because overlapping renders made it double-count. Verified: `npm run check` 0
  errors (2 pre-existing warnings), unit 103/103 across 20 files, `test:db` 44/44
  (RLS isolation unchanged with the one-statement setup), `npm run build` clean,
  `secrets:check ok`. Not checked by hand in a browser; the measurement drove
  fetches from the signed-in tab. Panel endpoints still take up to three
  transactions per open — the same change applies there.

- **2026-11-22 — Stage 3 baseline measured; instrumentation committed (`2b21ef8`).**
  `src/lib/nav-timing.ts` times three layers behind `NAV_TIMING=1` — the proxy's
  `auth.getUser()`, the page's `getSessionUser()`, and each `withTenant` split into
  connect / setup (begin + role + claims) / work / commit — and logs one line per
  sample. `npm run perf:nav -- <log> [--since=<epoch ms>]` turns those lines into
  p50/p95. With the flag unset the helper returns the callback untouched, so the
  committed path is unchanged. Method: restarted `next dev` on :51852 with
  `NAV_TIMING=1`, drove 40 authenticated navigations from the signed-in tab
  (`/`, `/products`, `/inventory`, `/suppliers`, `/purchase-orders`, 8 rounds of 5)
  with `fetch(..., { cache: "no-store" })` after a warm-up round, then read the log
  from a timestamp marker. Results (ms):

  | layer            | n   | p50  | p95   | max   |
  | ---------------- | --- | ---- | ----- | ----- |
  | `proxy.auth`     | 42  | 89.3 | 623.0 | 692.7 |
  | `session.auth`   | 41  | 92.9 | 510.4 | 544.3 |
  | `tenant.connect` | 114 | 2.5  | 21.8  | 118.7 |
  | `tenant.setup`   | 114 | 15.2 | 111.8 | 430.0 |
  | `tenant.work`    | 114 | 5.6  | 100.3 | 194.5 |
  | `tenant.commit`  | 114 | 1.3  | 76.3  | 182.1 |

  Client wall clock for the same navigations, measured in the page: p50 333.9 and
  213.2 in the two 20-navigation batches, p95 884.5 and 910.7. Median tenant
  transactions per render: 3. Reading: the two auth checks cost about 180 ms p50
  together and are bimodal — p95 near 0.5–0.6 s for a single check, which is the
  shape of a Supabase round trip (possibly a token refresh), not of local work. The
  database side is about 25 ms p50 per transaction and about 75 ms for a typical
  page, but `tenant.setup` alone reaches 112 ms p95 / 430 ms max, so the three
  statements that open a transaction are the DB component worth attacking first.
  Caveats: this is `next dev` on Windows against the Docker Postgres, so it is a
  development baseline, not the stage; the report's per-navigation total sums
  samples from layout and page renders that overlap, reads higher than the client's
  wall clock and is not used as the headline; unauthenticated requests log
  `proxy.auth` at ~0.3 ms (no cookie, no network), so only the signed-in path was
  measured. Next: item 3 and item 4 against this baseline, then `getClaims` only if
  the JWKS prerequisite holds.

- **2026-11-22 — The panels share one fetch body, and an opened panel announces itself.**
  `src/components/panel-loader.tsx` holds the loading/failed/ready body the four
  columns had each grown (`PanelLoader`), the panel-shaped skeleton, and the shared
  "not in this business" notice, so a column now only maps its payload to a panel.
  Opening renders one live region in `PanelGrid` (`"<label> opened"`), which is the
  whole announcement; the skeleton is `aria-busy` instead of a second live region, so
  a screen reader hears one sentence and not two. The unused `onNavigate` prop on
  `PanelLink` is gone. Covered by `tests/unit/panel-loader.test.ts` (2 cases: frame
  then payload; a failed request's retry fetches again). Verified: `npm run check` 0
  errors (2 pre-existing warnings), `npm run test` 103/103 across 20 files. Not
  checked with a screen reader: the announcement's wording and timing are unverified
  by ear, and no panel has been opened signed in.
  The three forms' Cancel links (`ProductForm`, `SupplierForm`, `PurchaseOrderForm`)
  now use `PanelLink` too, so cancelling closes the panel with a `replaceState`
  instead of a page render; `PanelLink` degrades to a normal link outside a provider,
  so a form rendered without one still works.
- **2026-11-22 — Every list panel opens without a page render, and Back closes it.**
  Inventory, suppliers and purchase orders joined products. Each screen has its own
  endpoint (`/api/inventory/panel`, `/api/suppliers/panel`,
  `/api/purchase-orders/panel`) that resolves the business from the session, validates
  the request with Zod and answers `private, no-store`; each page no longer fetches
  the panel's data (inventory drops `getInventoryDetail`, suppliers `getSupplier` and
  `listSuppliedProducts`, purchase orders `getPurchaseOrder`, `getOrderFormOptions`
  and the draft defaults). The order endpoint owns what the page used to compute: the
  draft editor's options and defaults, and a fresh receipt idempotency key per
  request. The shared panel request schema lives in `lib/panel.ts`; orders extend the
  idea with their own because `saved` there is a word (`ordered`, `cancelled`, …), not
  a boolean. History: opening a panel now pushes an entry and closing replaces it, so
  Back closes an open panel instead of leaving the screen, and a `popstate` listener
  puts the panel back in step with the address bar. Verified: `npm run check` 0 errors
  (2 pre-existing `_role`/`_action` warnings), `npm run test` 101/101 across 19 files
  (2 new: closing replaces rather than stacking an entry, and a popstate closes the
  panel), `npm run build` clean with the three new dynamic routes, `secrets:check ok`.
  Not verified in a browser: no panel has been opened, edited, ordered, received or
  archived signed in, and Back/Forward were only simulated in jsdom.
- **2026-11-22 — The product panel no longer re-renders the page.** A row click used
  to change `?product=` and re-render the route, which fetched the list, the
  categories and the suppliers again to open one panel. `PanelProvider` holds the
  panel's URL state and writes it with `history.replaceState`, which Next folds into
  the router without a server render; `PanelLink` takes over only an ordinary left
  click, so middle click, a new tab, no-JS and any screen without a provider stay
  ordinary links. The panel reads `/api/products/panel`, which resolves the business
  from the session and the active-business cookie — never the query string —
  validates the request with Zod and answers `private, no-store`. `products/page.tsx`
  no longer calls `getProduct` or `listSuppliers`, so a row click leaves the list
  query untouched. The open row is marked from the link's own state
  (`data-panel-active` plus a `:has` rule) because no server render moves it. Cost,
  accepted: on a reload or a shared link the panel now arrives in two steps, frame
  then data, instead of being in the first HTML. Verified: `npm run check` 0 errors
  (2 pre-existing `_role`/`_action` warnings), `npm run test` 99/99 across 19 files
  (3 new panel tests: a click opens without navigating and records the URL, a deep
  link starts open, closing returns to the list's own URL), `npm run build` clean
  with `/api/products/panel` among the dynamic routes, `secrets:check ok`. Not
  verified in a browser (no account password): no row click, deep link, edit, archive
  or save has been walked through, and inventory, suppliers and purchase orders still
  render their panels the old way.
- **2026-11-22 — Table-change loading on products and inventory.** A table change no
  longer raises the viewport bar; the table carries its own loading state.
  `ResultsBusy` (`src/components/results-busy.tsx`) wraps the list region with
  `aria-busy` and `data-busy`, and is driven by reporters rather than by guesswork:
  `LinkBusy` inside each pager control (`useLinkStatus`) and `TransitionBusy` in
  `FilterForm`. `FilterForm` asks whether a region encloses it (`useResultsRegion`)
  and drops its own sr-only "Updating results" when one does, so a filter apply is
  announced once on products and inventory; the suppliers and purchase-order bars
  have no region and keep announcing for themselves. While busy, `globals.css` hides `tbody[data-rows]` and reveals the
  `tbody[data-skeleton]` each table always renders, so the header, columns, filter
  bar and pager never move — the rows are replaced in place. `ProductTable` and
  `InventoryTable` render eight skeleton rows sized to their own columns (five for a
  viewer, six otherwise). Reports keeps option D: no skeleton and no bar, only the
  pager's "Loading page N…", because its four report tables have four shapes. The
  top bar remains for rail navigation, where there is no table to replace.
  Verified: `npm run check` 0 errors (2 pre-existing `_role`/`_action` warnings),
  `npm run test` 94/94 across 18 files (2 new: the region flips with its link and
  back, the table keeps its rows and skeleton in separate bodies), `npm run build`
  clean (10 routes, all dynamic), `secrets:check ok`, and the running dev server's
  compiled stylesheet contains both `data-busy`/`data-skeleton` rules. Not verified
  in a browser (no account password): how the swap reads on a throttled connection
  at 50 rows, with the pager below the fold, is unreviewed.
- **2026-11-22 — Pending state on the list pagers.** `Pagination`
  (`src/components/pagination.tsx`) replaces the three hand-written pagers on
  products, inventory and reports. Every control is still a `<Link>` to a real URL,
  so `/products?page=3` renders from the server on reload and nothing about the
  current page lives in client state; the addition is that `useLinkStatus` inside
  the anchor swaps the label to "Loading page 3…" (at the time it also raised the
  `RouteProgress` bar; the table-loading slice above removed the bar for table
  changes). A `searchParams` change has no other built-in feedback, because a
  resolved `loading.tsx` never re-fires. Verified: `npm run check`
  0 errors (2 pre-existing `_role`/`_action` warnings), `npm run test` 92/92 across 17
  files (4 new pagination tests: single page renders nothing, neighbour hrefs,
  end-of-range controls omitted, pending label and bar), `npm run build` clean (10
  routes, all dynamic), `secrets:check ok`. A first pass removed the `next/link`
  import from the reports page and missed a second `<Link>` further down it; lint
  caught it (`react/jsx-no-undef`) and the build repeated it (`TS2304`), the import
  was restored and all four gates re-ran on the fixed tree. Not verified in a
  browser (no account password): neither the pending label nor the bar has been
  seen on a throttled connection.
- **2026-11-22 — Loud pending state on `feat/navigation-loading-feedback`.** A route
  click now paints `RouteProgress` — a 3px indeterminate accent bar fixed to the top
  of the viewport — in the same frame as the click, because a destination's
  `loading.tsx` cannot paint until that route's first bytes arrive. The reason the
  skeleton arrived late on a throttled `next dev` session: Next 16 disables viewport
  prefetching in development (`links.js`, "compiling the target page"), so the click
  is always a cold round trip and the skeleton commits only when the stream starts.
  The bar is driven by `useLinkStatus` inside `NavPending` and by `FilterForm`'s
  transition; it is `aria-hidden` (the destination's `LoadingAnnouncement` carries
  the announcement) and becomes a static segment under `prefers-reduced-motion`.
  Verified: `npm run check` 0 errors (2 pre-existing `_role`/`_action` warnings),
  `npm run test` 88/88 across 16 files (2 new route-progress tests; nav-pending now
  also asserts the bar), `npm run build` clean (10 routes, all dynamic in this
  build's output, proxy middleware present), `secrets:check ok`. Not verified in a
  browser: still no account password, so the bar's visibility and its timing on a
  throttled connection are unreviewed. The `getClaims` work is recorded in
  `src/proxy.ts` and `docs/known-limitations.md` ("Navigation latency") and is not
  implemented.
- **2026-11-22 — Navigation feedback (Stage 1) on `feat/navigation-loading-feedback`.**
  Three commits, one per slice. Products, inventory, suppliers and purchase orders
  now have their own `loading.tsx` built from `PageSkeleton`,
  `ListHeaderSkeleton`, `FilterBarSkeleton` and `TableSkeleton`, so a route change
  paints that screen's header, filter bar and table shape instead of the
  dashboard-shaped group fallback. `NavPending` renders a dot inside each rail link
  while `useLinkStatus` reports the navigation pending. The four filter bars now
  submit through `FilterForm`, which pushes the same URL with
  `router.push(url, { scroll: false })` inside a transition and keeps `method="get"`
  and `action` as the pre-hydration fallback, so applying a filter no longer
  reloads the document. Verified: `npm run check` 0 errors (the 2 pre-existing
  `_role`/`_action` warnings), `npm run test` 86/86 (7 new: five filter-form, two
  nav-pending), `npm run build` clean with all 8 app routes dynamic and
  `/sign-in` static, `secrets:check ok`. Not verified: any of it in a browser —
  the local and stage apps need the Supabase account password, which is not held
  here — so the skeletons and the pending dot have had no visual review, and no
  navigation timing was taken on the stage. Stage 2 (static chrome outside the
  page's awaits, a panel boundary so a row click stops re-rendering the list) and
  Stage 3 (measure the auth round trip, then `getClaims`, the count inside the list
  query, one transaction per page) are not started; the `getClaims` prerequisite —
  asymmetric JWT signing keys and a published JWKS — is recorded in `src/proxy.ts`
  and `docs/known-limitations.md` under "Navigation latency".
- **2026-11-22 — Migration `0007` applied to hosted Supabase under Gate D.** Pre-flight, read-only: 7 tracked with `0006` newest; `has_schema_privilege('authenticated','public','USAGE')` true and `CREATE` false; `public` owned by `pg_database_owner` with `authenticated=U` already in its ACL; 2 businesses, 220 products, 219 movements, 2 orders. `npm run db:migrate:hosted` printed `applied 1 migration(s), 8 tracked in total` (switched to session mode 5432, auth shim skipped). Post-checks: 8 tracked with newest `1795344385254` (`0007`), USAGE true, CREATE still false, ACL unchanged (the grant added nothing because Supabase already provides it), every count unchanged. Second run: `applied 0 migration(s), 8 tracked in total`. Stage UI sign-in and `test:db` against hosted deliberately not run: the migration only adds a privilege Supabase already had.
- **2026-11-22 — Schema-wipe recovery is a committed migration (`0007`).** `0007_public_schema_usage.sql` grants `USAGE` on schema `public` to `authenticated` (journal entry 7), so a wiped local database no longer depends on a hand-run grant. Proved on a wiped schema: `public` recreated with an empty ACL left `has_schema_privilege('authenticated','public','USAGE')` false, `npm run db:migrate` applied 8 migrations and set `{app=UC/app,authenticated=U/app}`, `npm run test:db` passed 44/44 with no manual grant, and a second `db:migrate` applied 0. Demo data restored with `db:seed` (2 businesses, 220 products, 219 movements, 2 orders) and `db:link-user`; SQL re-checked 60/9 cafe, 160/6 retail, $4,505.30 at cost, 1 open order, $131.80 on order. Gates: lint 0 errors (2 pre-existing warnings), typecheck clean, `npm run test` 79/79, `npm run build` clean, `secrets:check ok`; `prettier --check .` fails only on the generated, untouched `next-env.d.ts` (CRLF in this working copy). Hosted Supabase is still at 7 tracked migrations until `db:migrate:hosted` runs.
- **2026-11-22 — Deployment verified on the Vercel stage.** Supabase redirect allowlist confirmed for `http://localhost:25000/**` and `https://inventory-stage.vercel.app/**`; `main` (through `e50688a`) pushed and deployed successfully; a signed-in re-check on the stage returned the seeded baseline — 60 products, 9 suppliers, 1 out / 1 low, $4,505.30 at cost, 1 open order, $131.80 on order. Reported by the user; not re-observed from this machine. `npm run test:db` 44/44 after restoring the `public` schema grant (see known limitations); other gates `Not run` for this docs-only update.

- **2026-11-22 — Demo walkthrough approved; demo will be hosted.** User approved `local/phase-6/demo-walkthrough.html` and chose the extend-seed/reset option for hosted data. Next is deployment verification: redirect allowlist, redeploy, stage auth re-checks.
- **2026-11-22 — Hosted demo data path built and verified.** `db/seed-hosted.ts` (`db:seed:hosted`) loads the same Demo Cafe/Retail baseline onto Supabase without touching `auth.users` (ids passed as args, verified before writing; loopback refused; opening movements recorded as the linked owner). Applied the 3 pending hosted migrations (7 tracked), seeded with `owner@cafe.test` owning both businesses: 2 businesses, 2 memberships, 220 products, 219 opening movements, 2 purchase orders. Hosted figures equal the script baseline (60 products, $4,505.30, 1 out / 1 low, 1 open order, $131.80 on order; Pork belly then Cocoa; PO-0001 ordered, PO-0002 draft; retail 160/6/0). Gates: typecheck 0 errors, eslint clean on the new file, prettier clean, unit 79/79, production build clean, `secrets:check ok` (full `npm run check`/`test:db` not re-run; change is additive and hosted-only). Review deduped the shared catalogue/order/count SQL into `db/seed-shared.ts` (both seeds use it; stale "arrives with Phase 5" notes now point at `db:seed:hosted`); re-verified after the dedupe: typecheck 0 errors, eslint clean on all three seed files, prettier clean, unit 79/79, `db:seed` and `db:seed:hosted` both re-run idempotent with identical counts, production build clean, `secrets:check ok`.
- **2026-11-22 — Demo walkthrough dry run on a freshly reset local database (uncommitted).** Wiped `public` + `drizzle` tracking, `db:migrate` applied 7, `db:seed` reported `2 businesses, 3 demo users, 3 memberships, 220 products, 219 opening movements, 2 purchase orders`, re-linked `owner@cafe.test` to both businesses. SQL as owner confirmed the script baseline (Demo Cafe 60 products, 9 suppliers, 1 out / 1 low, $4,505.30 at cost, 1 open order, $131.80 on order; Pork belly 0/2 first, Cocoa CAF-040 1 ea/1 low; Tomatoes CAF-001 18 kg; PO-0001 ordered 12/20/3 @ 4.20/2.60/9.80; Settings 60/9/9/2/59/0; retail 160/6/0). Dev-server routes `/`, `/products`, `/suppliers`, `/inventory`, `/purchase-orders`, `/settings` all 307 to sign-in (auth guard, correct). Fixed `local/phase-6/demo-walkthrough.html`: 59 movements exact, Low-or-out handoff to Stop 4, cocoa CAF-040 / $15.20 each with no product-panel ledger, supplier panel carries no order history (PO-0001 lives on `/purchase-orders`), UI status labels (Partly received / Received), full over-receipt quote, exact not-in-business quotes, reset text includes categories, troubleshooting 60-product baseline. Gates `Not run` (local-only HTML, no app code changed). Remains before the demo is ready: walkthrough review/approval, then deployment verification (hosted data path, redirect allowlist, redeploy, stage auth re-checks).
- **2026-11-22 — Phase 6 empty, loading and error states; demo switching.**
  Empty states: a no-match search on products, suppliers, inventory and purchase
  orders each rendered its own copy and a Clear filters control (“No products
  match those filters”, “No suppliers match those filters”, “No orders match
  those filters”; screenshot `local/phase-6/empty-products.png`), and the stock,
  movement and order-status reports did the same while keeping the export link.
  Loading: with `products` locked inside a transaction, a client navigation to
  Products showed the route skeleton under the live shell — `aria-busy="true"`,
  the screen-reader announcement “Loading page”, and the business switcher still
  usable (`local/phase-6/loading-products-skeleton.png`); releasing the lock
  resolved to 62 products. Error: revoking `select` on `products` from
  `authenticated` produced a page-level failure and the app's own panel, “This
  screen could not load” with a Try again button, inside the shell
  (`local/phase-6/error-page-boundary.png`); the grant was restored immediately.
  Stopping Postgres instead failed in `listBusinesses` inside the layout, which
  sits above that boundary: the browser got Next's generic “This page couldn’t
  load / Reload” page with no shell or nav (plus the dev overlay), not the app's
  error panel (`local/phase-6/error-db-down.png`); the container was restarted and
  the page recovered after a reload. Unknown routes (`/dashboard` — the dashboard
  lives at `/`) show Next's unstyled default 404 with no shell
  (`local/phase-6/error-unknown-route-404.png`). D4 (default 404) is fixed with a
  styled `src/app/not-found.tsx` that offers the dashboard and products; D5
  (layout failures bypass `error.tsx`) is fixed with a root boundary
  `src/app/error.tsx` above the shell layout, verified by stopping Postgres:
  `/products` showed the shared panel with Try again instead of Next's page
  (`local/phase-6/error-root-panel.png`), and a reload once Postgres was back
  returned 62 products. That retry itself failed after the restart and only a
  reload recovered, which is logged as an open limitation. Not verified:
  whether Try again recovers without a reload, because the automated tab reports
  `document.visibilityState: hidden` and pauses the streamed reveal; the reload
  that flushed the queue returned 62 products. No data changed: the revoked grant
  was restored and the container is running. Demo switching: `db:link-user` now
  accepts `both` and defaults to it, linking the Supabase user to Demo Cafe and
  Demo Retail in one run; rerunning it for `owner@cafe.test` made the selector
  offer both without SQL, and switching moved 62 cafe products to 160 retail and
  back with no cross-business row. Gates after the script change: `check` 0 errors
  (2 pre-existing `_role`/`_action` warnings), unit 79/79 across 13 files, DB
  44/44, build clean, `secrets:check ok`.
- **2026-11-22 — Phase 6 tenant isolation walk, no defects.** Signed in as
  `owner@cafe.test`. The account is a member of Demo Cafe only, so foreign ids
  were tried first without any access to Demo Retail: `/products?product=` with
  a retail product id, `/suppliers?supplier=` with a retail supplier id and
  `/inventory?product=` with the same product id each rendered the neutral "not
  in this business" panel, and no retail name, SKU or cost appeared anywhere on
  the page (screenshot `local/phase-6/isolation-product-foreign.png`). A random
  order id on `/purchase-orders?order=` gave the same neutral "That order is not
  in this business" panel. To walk the switch itself, a temporary `owner`
  membership in Demo Retail was added for the seed's retail business, because
  the selector only lists businesses the user belongs to; the page then offered
  both. Switching to Demo Retail moved every screen to retail data (160 products
  with `RET-` SKUs, 6 suppliers, 0 orders, $0.00 on order, no `CAF-` or Journey
  rows; `local/phase-6/isolation-retail-switched.png`), and while it was active
  the cafe product, supplier and PO-0003 ids each returned "not in this
  business" with no cafe row or value on screen. Switching back restored 62
  products and 10 suppliers with no retail row, and the cafe's own PO-0003 still
  opened normally, so the refusals are tenant-specific rather than a broken
  lookup. The temporary membership was deleted afterwards: the selector lists
  Demo Cafe only again, and the retail ids are refused as before. No defect was
  found; the only caveats are that a business cannot be selected without a
  membership (by design, `listBusinesses`), and Demo Retail has no purchase
  orders, so the foreign-order attempt could only run in the retail→cafe
  direction.
- **2026-11-22 — Phase 6 journey pass, with D1 and D2 fixed.** Walked the four
  core journeys in the preview as `owner@cafe.test`, checking Postgres after each
  step. Products: created JRN-001 with cost, sell and reorder level, edited name
  and cost, archived (61→60 with a notice), restored (60→61); a duplicate SKU was
  refused and a 120-character limit was enforced. Suppliers: created Journey
  Produce Co (9→10), edited contact and phone, archived (10→9, hidden from the
  list), restored (9→10), and its product filter in the order editor listed only
  its own product. Stock: +5 in, −2 out, an adjustment without a reason refused,
  then +1 adjustment; the ledger read 5/−2/+1 summing 4, with value at cost
  moving 19.00 → 11.40 → 15.20. Purchasing: PO-0003 drafted at 38.00, marked
  ordered, an over-receipt of 12 refused ("Only 10 kg … is outstanding"), a
  partial 6 posted one receipt and left it partly received, a duplicate submit
  from a stale second tab was refused, and the final 4 closed it at 10/10 with
  two delivery lines and no double count (ledger sum 14, two receipt lines).
  Three defects were logged with screenshots and field read-backs rather than
  fixed mid-pass: D1, both forms blanked after a rejected save
  (`local/phase-6/journey-product-form-reset.png`); D2, the movement select read
  "Stock in" beside an adjustment's direction field
  (`local/phase-6/journey-adjustment-reset.png`); D3, a stale "saved" notice
  stayed on screen through archive and restore. All three are now fixed: D1 and
  D2
  are fixed in `0ef1b41` (product and supplier fields held in state) and
  `b368be9` (held select values re-applied after React's post-action reset),
  each with a jsdom test that failed on the old code first — `expected '' to be
'Journey Apples'`, and `expected 'stock_in' to be 'adjustment'`. Both fixes
  were re-checked in the browser on the same screenshots
  (`local/phase-6/supplier-form-retained.png`,
  `local/phase-6/movement-form-retained.png`). D3 is fixed in `1219908`: archive
  and restore submit through `src/components/archive-form.tsx`, which clears the
  one-shot `saved` flag from the URL after the action, so the notice no longer
  sits over the new state while filters, page and the open panel stay put. Four
  jsdom tests in `tests/unit/archive-notice.test.ts` cover archiving and
  restoring a product, archiving a supplier, and the no-op when no notice is
  present; three of them fail against the old panels (`expected "vi.fn()" to be
called with arguments: ['/products?product=p1']`). Walked in the browser on
  Journey Apples and Journey Produce Co: the banner showed before the action and
  the URL lost `saved=true` afterwards, with the archived or restored state in
  its place; both rows were left unarchived. Gates after all three fixes: `check`
  0 errors (2 pre-existing `_role`/`_action` warnings), unit 79/79 across 13
  files, DB 44/44, build clean, `secrets:check ok`. The journey rows were left in the
  local database for inspection; the Settings reset restores the seeded baseline.
  Not verified: tenant isolation and empty/error states in the browser, real-mouse
  interaction on a few buttons (the automated tab reports
  `document.visibilityState: hidden`), and the retail business (only the cafe
  account is linked).
- **2026-11-22 — Phase 6a: responsive pass and viewer visibility (committed `a392ca2`).**
  The four list screens now share `src/components/detail-panel.tsx`: the sticky
  360px column from 900px, and below that a fixed overlay under the header with
  a scrim that closes it, so opening a row no longer pushes the table away on a
  phone. `globals.css` gains a `max-width: 899px` block that lifts every control
  to 44px and gives table row links padding, instead of touching ~110 class
  usages; the mobile nav links got `shrink-0` so labels stop colliding. Measured
  in the preview at 390×844, 768×900 and 1280×900: no page-level horizontal
  overflow on dashboard, products, inventory, purchase orders, suppliers,
  reports or settings; panels are 350/668px overlays below 900px and a 360px
  column beside the list at 1280. Viewer (role `viewer`) now receives no cost or
  value anywhere: `listBusinesses` returns the membership role (failing closed to
  `viewer`), dashboard stock-value card, product cost/selling, inventory value,
  order value and unit costs, report cost/value columns and the valuation table
  are all omitted, write controls inside those panels disappear, and
  `/reports/export` answers 403. Verified by temporarily setting
  `owner@cafe.test`'s cafe membership to `viewer`: every screen carried no `$`,
  reset panel absent, all four exports 403; restoring `owner` brought the values
  and the 200 export back. Gates: `check` 0 errors (2 pre-existing `_role` /
  `_action` warnings), unit 72/72, DB 44/44, build clean, `secrets:check ok`.
- **2026-11-22 — Phase 5 slice 2 committed as `906a7c2`.** Demo reset. Settings
  gains a Demo data panel showing what the business currently holds (products,
  categories, suppliers, orders, movements, receipts) and a typed-confirmation
  reset. The work goes through `private.reset_demo_business(business_id, payload)`,
  a `SECURITY DEFINER` function that checks the caller owns the business, deletes
  its rows in foreign-key order (receipt lines, receipts, order lines, orders,
  ledger, products, suppliers, categories) and rebuilds the catalogue, opening
  balances and demonstration orders from the payload. The payload is built from
  `db/seed-demo.ts`, which `db:seed` now also uses, so a reset lands on exactly the
  seeded baseline rather than a second, drifting copy: 60 cafe products, 160 retail
  lines, 9/6 suppliers and the same two cafe orders (PO-0001 ordered, PO-0002
  draft). The function bounds the payload (50 categories, 50 suppliers, 500
  products, 20 orders), refuses any status other than draft/ordered, and raises
  rather than writing a product or order line it cannot resolve. The app still
  never holds an owner connection; owners see the panel, staff and viewers get a
  line saying only an owner can reset. Verified: seed refactored and run twice with
  identical output (2 businesses, 3 demo users, 4 memberships, 220 products, 219
  opening movements, 2 purchase orders); unit 72/72 (6 new for the payload);
  database 44/44 (6 new: rebuild and reported counts, the payload's on-hand and
  order values, another business untouched, staff/viewer/stranger refused with the
  same message, no-session refusal, and rollback when an order line names an
  unknown product); check 0 errors (2 pre-existing warnings); production build 0
  errors; `secrets:check` ok. In a browser as `owner@cafe.test`, the panel read 60
  products, 9 categories, 9 suppliers, 2 orders, 60 movements and 0 receipts after
  a deliberate 2 kg stock-in, the button stayed disabled until RESET was typed, and
  the reset reported "Demo data restored: 60 products, 9 suppliers, 2 orders and 59
  opening movements." Postgres then showed the drift gone (tomatoes 18 again, 59
  movements, no receipts, PO-0001 ordered with three lines and nothing received,
  PO-0002 still draft) and the retail business untouched at 160 products and 160
  movements; the dashboard returned to $4,505.30 with one open order and $131.80 on
  order. Not verified: a staff or viewer signed in against the panel (the database
  refuses them, and the screen reads the role); the retail business's reset in a
  browser (only the cafe account is linked, though the retail payload is unit
  tested); narrow widths and touch targets.
- **2026-11-22 — Phase 5 slice 9 committed as `d2d0149`.** Reports and CSV
  export. The placeholder is replaced by five reports over the same rows the
  operational screens use: stock on hand (search, stock status), low stock (the
  same query pinned to shortages, out of stock first), the movement ledger with a
  product search, movement type and a date range, order status with received lines
  and outstanding value, and valuation at cost grouped by category with each
  category's share. Stock on order counts `ordered` and `partially_received` only,
  and a draft's outstanding value is zero rather than its full value. Every list is
  paginated at 50 and lives in the URL, so a filtered view can be bookmarked.
  `GET /reports/export` runs the identical query with the page limit removed and
  returns RFC 4180 CSV with CRLF line endings, a `content-disposition` filename
  (`demo-cafe-stock-2026-11-22.csv`) and `private, no-store`; the business comes
  from the session, never the URL, and text cells a spreadsheet would treat as a
  formula are prefixed with an apostrophe while numbers stay numeric. Verified:
  check 0 errors (2 pre-existing warnings); unit 66/66 (21 new: CSV escaping and
  injection guard, filename, URL parsing, per-report CSV rows); database 38/38;
  production build 0 errors with `/reports` and `/reports/export` present;
  `secrets:check` ok. In a browser as `owner@cafe.test`, each report matched
  Postgres directly: stock 60 products in two pages (50 + 10) with $4,505.30 of
  value, low stock 2 products with Pork belly (0 of 2) above Cocoa powder (1 of 1),
  movements 59 lines with an opening-balance label and a reference column, order
  status 2 orders with PO-0001 owing $131.80 and the draft owing nothing, and
  valuation 9 categories totalling $4,505.30 at 100%. Search plus the shortage
  filter returned 1 product and the export link carried both parameters; choosing
  a received-only filter produced the empty state and a header-only CSV; a
  same-day date range returned 59 on screen and in the file; an impossible date
  was ignored; and stock page 2 exported all 60 rows. The unauthenticated export
  request is redirected to sign-in, so no CSV is served without a session. Not
  verified: the retail business's reports in a browser (only the cafe account is
  linked); narrow widths and touch targets; a CSV opened in Excel or Sheets.
- **2026-11-22 — Phase 5 slice 8 committed as `0291bad`.** Dashboard. The
  placeholder is replaced by figures read from the tables on every request: a
  five-stat strip (products, stock value at cost, low or out, open orders with the
  value on order, suppliers), a needs-attention table (out of stock first, then
  low, each with on-hand, reorder level, quantity on order and supplier) and the
  eight most recent ledger lines. `src/lib/dashboard.ts` runs three reads in one
  `withTenant` transaction, and stock on order counts `ordered` and
  `partially_received` orders only, so a draft reserves nothing. Each stat links
  to the screen behind it. The movement labels now cover `opening` and `received`,
  which the inventory history previously rendered blank; both screens share
  `LEDGER_MOVEMENT_LABELS`. Verified: check 0 errors (2 pre-existing warnings);
  unit 45/45 (1 new); database 38/38; production build 0 errors; `secrets:check`
  ok. In a browser as `owner@cafe.test` the page showed 60 products, $4,505.30 at
  cost, 2 low or out (1 out · 1 low), 1 open order with $131.80 on order and 9
  suppliers, each equal to the same figures queried directly in Postgres; Pork
  belly (0 of 2) sorted above Cocoa powder (1 of 1) with their suppliers; and the
  eight newest movements all carried "Opening balance". A scratch ordered order
  for 6 × Cocoa powder raised open orders to 2, the value on order to $223.00 and
  showed 6 on order on Cocoa's row, then was deleted to restore the baseline. Not
  verified: the retail business's dashboard in a browser (the cafe account is the
  only linked membership); narrow widths and touch targets.
- **2026-11-22 — Phase 5 slice 7 committed as `5691948`.** Purchase orders and
  transactional receiving. Migration `0005` adds `private.receive_purchase_order`
  and `private.set_purchase_order_status`, and takes the integrity fields away
  from the application role: `authenticated` can no longer insert or update
  `status`, `ordered_at`, `received_quantity` or a receipt directly (column-level
  grants), order edits are draft-only by policy, and the transitions
  draft→ordered, draft/ordered/partly received→cancelled are the only ones the
  function allows. Receiving locks the order, replays a repeated idempotency key
  instead of double-posting, rejects duplicate lines in one payload, refuses a
  line from another order, rejects over-receipt with the outstanding quantity and
  product in the message, writes one receipt, its lines and one `received`
  movement per line, raises the line balances and moves the status. The screens
  add a dense order list with search and status filters, a supplier-filtered
  draft editor (cost pre-filled from the product), the detail panel with lines,
  outstanding quantities, delivery history, mark-ordered and a confirmed cancel,
  and a per-delivery receiving form pre-filled to what is due with a
  server-generated idempotency key. The seed adds PO-0001 (ordered, three produce
  lines) and PO-0002 (draft, dairy) and stays idempotent across runs. Verified:
  migration applied (1 file, 6 tracked); unit 44/44 (12 new); database 38/38 (18
  new, including idempotent replay, a reused key on another order, duplicate
  lines, another order's line, over-receipt writing nothing, direct writes to
  `received_quantity` refused, draft-only line edits, one-open-order and both
  concurrency cases); check 0 errors; secrets ok; production build 0 errors. In a
  browser as `owner@cafe.test`: 2 orders with 1 awaiting delivery and $131.80 on
  order; PO-0001 showed three lines and the receiving form; a 5-of-12 tomato
  delivery left the order partly received, 2 of 3 lines complete, $29.40 still on
  order and one three-line receipt; 8 tomatoes against 7 outstanding was refused
  with "Only 7 kg of Tomatoes, truss is outstanding on this order." and wrote
  nothing; the remaining 7 completed the order, produced a second receipt and
  moved on-hand by exactly 12 kg tomatoes, 20 kg potatoes and 3 kg garlic;
  PO-0002 opened as a draft with its two lines, saved unchanged as a draft and
  created PO-0003 for Harbour Line Meats at $95.30, which then marked as ordered.
  The scratch order was deleted and PO-0001 restored to ordered with no receipts,
  so the demo baseline is unchanged. Not verified: narrow widths and touch
  targets; the viewer role through these screens (the database refuses its writes
  but cost and value are still visible); a real delivery on a phone.
- **2026-11-22 — Phase 5 slice 6 committed as `872555d`.** Stock ledger and
  inventory. Migration `0004` adds `private.record_stock_movement`, a
  `SECURITY DEFINER` function and the ledger's only write path (`authenticated`
  still holds no INSERT grant): it checks membership and owner/staff, locks the
  product row, recomputes the sum and raises instead of allowing a negative
  result, requires a reason for an adjustment, records the caller, and refuses
  `opening` so the manual form cannot mint an opening balance. The inventory screen
  reads on-hand from `product_stock` and offers search, category, stock status and
  three sorts, a summary of counts and value at cost, and a panel with position,
  unit, supplier, the last 12 ledger lines and a stock in / stock out / adjustment
  form. Writes are a server action that resolves the business from the session,
  validates with Zod (`stockMovementSchema`) and calls the function; the form
  cannot submit a final quantity, only a delta. Verified: migration applied (1
  file, 5 tracked); unit 32/32 (12 new); database 20/20 (11 new — role refusal,
  no membership, reason required, an unsupported type, negative stock with no row
  written, no existence oracle for another tenant's product, and two concurrent
  movements where the second is rejected after the lock is released); check 0
  errors; build 0 errors with `/inventory` as a dynamic route. In a browser as
  `owner@cafe.test`: 60 products, 1 out, 1 low, $4,505.30 at cost; the out filter
  returned Pork belly only; a 3 kg delivery showed 3 kg ok, $50.40 and a +3
  history line; 999 out was refused with the below-zero message and wrote nothing;
  an adjustment with no reason was refused; a 1 kg adjustment recorded -1, left
  2 kg low and moved the summary to $4,538.90. The two test movements were deleted
  afterwards, so on-hand is back to the seeded baseline. Form fields are
  controlled, because React resets an uncontrolled form after every action and a
  rejected quantity would otherwise vanish. Not verified: narrow widths and touch
  targets; the viewer role through a screen (the database refuses it, but no
  screen hides cost or stock value yet).
- **2026-11-22 — Phase 5 slice 5 built locally, uncommitted.** Suppliers: a dense
  list with search over name, contact or email and an archived toggle; a detail
  panel showing contact details, address, notes and the products supplied with
  their on-hand; create, edit, archive and restore through server actions that
  resolve the business from the session and validate with Zod. The seed now adds
  15 fictional suppliers — nine for the cafe, six for the retail store — with
  reserved `.invalid` addresses and 5550-range phone numbers, and links every one
  of the 220 products to a supplier by category, so the product form's supplier
  select is live and the product panel shows the name. Verified: seed run twice
  keeps 9 and 6 suppliers and 220 products; no product is left without a supplier;
  the list rendered 9 cafe suppliers with per-supplier counts, Fresh Fields
  Produce listed its 12 produce lines, a probe supplier was created, archived and
  deleted, and the product form offered all nine with the placeholder hint gone.
  Gates: check 0 errors (2 pre-existing warnings), unit 20/20 (5 new), DB isolation
  9/9, build 0 errors, `secrets:check` ok. Not verified: narrow widths and touch
  targets, and the archived supplier's exclusion from the product form was read
  from the query rather than exercised with an archived row present.
- **2026-11-22 — Phase 5 slice 4 built locally, uncommitted.** Products and
  categories: a dense table with URL-held filters (name or SKU search, category,
  archived, five sort keys, 50-per-page pagination), a detail panel driven by
  `?product=`, create and edit forms, archive and restore, and category management
  in Settings. Writes are server actions that resolve the business from the
  session, validate with Zod (`productInputSchema`) and run inside `withTenant`, so
  a form's ids are lookups and never authority; a duplicate SKU is reported as a
  form error. The seed now carries the Gate A catalogue: 60 cafe ingredients and
  160 retail lines across 19 categories, plus 219 `opening` movements, so on-hand
  and the low/out states are real ledger sums. Verified: seed run twice reports 220
  products and 219 opening movements both times; `local/verify-products.ts` acting
  as the linked Supabase id returns 60 cafe products with categories resolved,
  search "tomato" finds 2, the Produce filter returns 12, the retail business
  returns 0 rows for the cafe owner, and a create → update → archive round trip
  hid the row from the default list while "Include archived" still showed it (the
  probe row was deleted afterwards). Gates: check 0 errors (2 pre-existing
  warnings), unit 15/15 (9 new), DB isolation 9/9, build 0 errors, `secrets:check`
  ok. Verified in a browser on 2026-11-22, signed in as `owner@cafe.test`: the list
  rendered 60 products with category counts and two pages, the detail panel and
  its edit form round-tripped a reorder change with a "Product saved" state,
  create normalised a lowercase SKU and added the row, archive hid that row and
  restore returned it, and Settings added a category. Probe rows were deleted
  afterwards.
- **2026-11-22 — Auth user linked; seed fixture collision fixed.** The Supabase
  account `owner@cafe.test` (id `7de96fda-b270-41b8-93d9-f9dd4ae50130`) was already
  confirmed, had a password, and recorded `last_sign_in_at` 2026-11-22 03:18:54, so
  password sign-in has succeeded against Supabase at least once. The first
  `db:link-user` run failed with `users_email_key`: the seed fixtures had claimed
  `owner@cafe.test`, `owner@retail.test` and `staff@cafe.test`, and email is unique
  in both the local shim and Supabase, so a developer who registered a seeded
  address could never link it. Fixtures moved to reserved `.invalid` addresses,
  re-seeded (2 businesses, 3 demo users, 3 memberships) and linked again.
  Verified: `withTenant(7de96fda-…)` returns `["Demo Cafe"]` while the retail owner
  sees `["Demo Retail"]` and a random id sees `[]`; a ledger insert as
  `authenticated` still fails `42501`; `current_user` and `role` are both
  `authenticated`. Gates: check 0 errors (2 pre-existing warnings), unit 6/6,
  build 0 errors with 8 dynamic routes plus static `/_not-found`, `secrets:check`
  ok. Not verified: a browser session rendering Demo Cafe after sign-in, because
  the account's password is not held here. Still open: Supabase redirect allowlist
  entries for `http://localhost:25000/**` and the stage origin.

- **2026-11-21 — Auth slice built locally, uncommitted.** Supabase Auth via
  `@supabase/ssr` (2 new dependencies), session cookies refreshed in `src/proxy.ts`
  (Next 16 renamed `middleware.ts`; a root-level `middleware.ts` never ran),
  protected routes redirecting to `/sign-in` with a validated `next` path, sign-in
  and sign-out server actions, and every query now running through
  `withTenant(userId)`: connect as `app_user`, `BEGIN`, `SET LOCAL ROLE
authenticated`, `set_config('request.jwt.claims', {sub}, true)`. Verified: `/` and
  `/settings` return 307 to `/sign-in` (`?next=%2Fsettings`), `/sign-in` 200, a
  wrong-password submit reached Supabase and rendered "Email or password is not
  correct.", `withTenant` returned only Demo Cafe for the cafe owner, only Demo
  Retail for the retail owner and nothing for a stranger, ledger insert `42501`,
  `current_user`/`role` both `authenticated`, `grep` finds no owner-URL reference in
  `src/`, and the DB suite still passes 9/9. Gates: check 0 errors, build ok
  (`ƒ Proxy (Middleware)`), unit 6/6, secrets ok. Not verified: a successful sign-in
  and the shell rendering real data for a signed-in user, because no confirmed auth
  user exists yet.
- **2026-11-21 — Phase 5 slice 1 built locally, uncommitted.** Direction C shell:
  76 px dark rail with 10 px labels from 600 px up, horizontal labelled bar below,
  compact top bar with the demo business selector, `sr-only` full nav names, and
  placeholder sections that state what is coming rather than showing dead
  controls. Settings reads real business fields. Verification: `npm run check` 0
  errors (2 pre-existing warnings), `npm run test:run` 6/6 (4 new business-selection
  tests), `npm run build` 0 errors with all 8 routes dynamic, `secrets:check` ok.
  The business selector was exercised in the browser: changing it fired the server
  action (`POST /` 200) and both the header and the page switched to Demo Retail;
  `/settings` with a `demo_business` cookie also rendered that business's name and
  id. The 375 px accessibility tree shows the horizontal labelled bar with full
  names. Not run: a human using the native select popup, and visual (pixel) review
  at any width.
- **2026-11-21 — Stage deployment live.** Vercel project `inventory-stage` at
  `https://inventory-stage.vercel.app` returns 200 with the tenant shell page, no
  deployment protection. Supabase Site URL set to the same origin; publishable key
  accepted by `/auth/v1/health` (200) and `/auth/v1/settings` (200, email enabled,
  signups open). The deployed build does not read any env var yet, because no
  product code exists, so the imported Vercel variables are unexercised. Auth
  redirect allowlist entries for `http://localhost:25000/**` and the stage origin
  are still to confirm.
- **2026-11-21 — Hosted database migrated, app role provisioned.** Applied the four
  migrations to the Sydney Supabase project (`db:migrate:hosted`: 4 applied, re-run
  0 of 4 tracked). Created `app_user` with `db:app-role` (login, noinherit, no
  bypassrls, member of `authenticated`) and wrote `DATABASE_URL_APP` to
  `.env.local`. Proved hosted isolation as `app_user`: stranger sees 0 rows across
  four tables, ledger and receipt inserts `42501`, cross-business product insert
  `42501` by RLS, direct select without `SET ROLE` `42501`. Compose stays the
  day-to-day database. Key model updated to publishable/secret, since Supabase
  deprecates `anon`/`service_role` at the end of 2026.
- **2026-11-21 — Gate D approved.** DD1–DD8 accepted as recommended: Supabase Free
  in Sydney, Vercel Hobby while internal, owner connection only for migrations,
  `app_user` through the transaction pooler as `authenticated`, no service-role key,
  private image bucket, migrations run from this machine. Record in
  `docs/decisions/0008-gate-d-approval.md`. Nothing hosted existed at approval;
  Phase 4 stays in progress until the hosted database is migrated and
  `npm run test:db` passes against it.
- **2026-11-21 — Database integration tests added; Gate D checklist prepared.**
  `tests/db/tenant-isolation.test.ts` runs against real migrations in CI and
  proves cross-tenant reads return nothing, a non-member sees nothing, and the
  ledger and receipts reject direct writes. Nine tests pass locally; the suite was
  mutation-checked (RLS disabled fails four; granting INSERT on `stock_movements`
  fails one), so the assertions are not vacuous. Gate D costs, credential split and
  env vars are in `docs/plans/phase-4-gate-d-checklist.md`; nothing hosted created.
- **2026-11-21 — Phase 4 local tooling complete.** `drizzle-kit` with a real config,
  three migrations (schema, placeholder retirement, RLS and tenant isolation), real
  `db:migrate` and `db:seed` runners, and a CI step that fails when no migration
  applies. Verified against PostgreSQL 17 in compose: fresh migrate applies 3 and
  exits 0; re-run applies 0 and exits 0; `db:migrate:ci` on a current database exits
  1; seed run twice reports 2 businesses, 3 users, 3 memberships both times; 10
  tables plus `product_stock` in `public`; the four placeholder tables gone; 24
  policies; a cafe owner sees 0 retail rows; a direct ledger insert as `authenticated`
  is denied. Deviations and their causes are in
  `docs/plans/phase-3-architecture.md` §13. No hosted resource created.
- **2026-11-21 — Phase 3 complete; Gate C approved.** Architecture pack
  `docs/plans/phase-3-architecture.md` accepted with all ten decisions (DC1–DC10) as
  recommended, and the three open questions resolved in
  `docs/decisions/0007-gate-c-approval.md`. The proposed DDL had been applied to
  PostgreSQL 17.12 in a scratch database with assertions on tenant foreign keys, the
  one-open-order index, over-receipt and RLS visibility; all passed. No product code
  written.
- **2026-11-21 — Phase 3 architecture pack prepared; Gate C pending.** Architecture,
  schema, RLS and tenant isolation, stock ledger, transactional receiving, auth and
  storage, environments, testing plan, risks and ten decision points recorded in
  `docs/plans/phase-3-architecture.md`. Verified while writing: `drizzle-kit` is not
  installed, `db/migrations/` is empty, `db/migrate.ts` and `db/seed.ts` only print,
  and the CI migration step therefore passes without touching a database — listed as
  Phase 4 prerequisites. The proposed DDL was also applied to PostgreSQL 17.12 in
  a scratch database with assertions on cross-tenant foreign keys, the
  one-open-order index, over-receipt and RLS visibility; all passed. No schema or
  product code in the repository changed.
- **2026-11-21 — Phase 2 complete; Gate B approved.** Three interactive
  directions and a comparison built and exercised in `local/phase-2-design/`
  (unversioned by design). Verified in a browser: business switching, partial
  receiving with over-receipt capped at the outstanding quantity, adjustments
  writing one ledger row, drawer and modal flows, split-view selection, and
  keyboard shortcuts; no console errors. Direction C adopted, with readability
  floors, a visible panel close and optional shortcuts recorded as required
  fixes; rationale in `docs/decisions/0006-gate-b-design.md`, design system in
  `docs/design-exploration.md`.
- **2026-11-21 — Phase 1 complete; Gate A approved.** Twenty public sources
  reviewed and logged; findings, matrix and synthesis in
  `docs/competitor-research.md`; personas in `docs/personas.md`; D1–D6 accepted
  in `docs/decisions/0004-gate-a-scope.md` and
  `docs/decisions/0005-stack-hybrid-supabase.md`. Verified: every claim traces to
  a dated public source, no product code written, research deliverables in
  `local/phase-1-discovery/`.
- **2026-11-21 — Phase 0 closed.** Repository assessment, proposed immediate plan
  and the assumptions/questions list recorded in
  `docs/plans/phase-0-assessment.md`. Gate A not yet requested.
- **2026-11-21 — Repository assessed and shell made runnable.** Declared and
  installed the toolchain, added the configs and a minimal App Router entry, and
  fixed two scripts that failed on their own. Verified: `npm run check`,
  `npm run test` (1 file, 2 tests), `npm run build`, `npm run secrets:check` all
  exit 0; smoke and 1 E2E test pass against a started server; CI run 44901773015
  succeeded on GitHub.
- **2026-11-21 — Project documentation imported.** Brief material moved from the
  local kit into `docs/`; stack conflict recorded in
  `docs/decisions/0003-stack-target.md`. No product code written.
