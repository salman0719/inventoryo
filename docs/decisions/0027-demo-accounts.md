# 0027 Admin-created demo accounts with token links

- **Date:** 2026-12-24
- **Status:** Accepted and implemented.
- **Relates to:** `0017-demo-seeding-cli.md` (one seeding implementation),
  `db/migrations/0045_demo_accounts.sql`, `0046_demo_link_expiry.sql`,
  `0047_demo_never_expires.sql`, `src/proxy.ts`,
  `src/app/admin/demos/`, `src/app/demo/`.

## Context

Customer validation (Phase 7) needs to hand a working demo to a potential
customer without creating a real account, waiting for approval, or sending email
that the built-in mailer cannot deliver. The admin panel already reviews
registrations and manages accounts, but it had no way to create an account or
give access without the normal email/password sign-in flow.

The request: an admin creates a demo account with demo data populated; access is
through a token-based URL instead of sign-in; the token invalidates after one
day while the account stays; the admin can make a new token URL for the same
account or delete the account completely.

## Decisions

- **DR1 — Admin-created account, seeded in one transaction.**
  `private.create_demo_account` (platform-admin guarded) inserts an inert
  `auth.users` row with no password and no identity, a business of the chosen
  demo dataset (`cafe` or `retail`), the owner membership, the link hash and the
  demo baseline. Supabase Auth can never sign the account in: the token link is
  the only door. Seed data comes from `buildResetPayload` through the shared
  `private.seed_demo_payload` helper, so a new demo account and a
  `reset_demo_business` cannot drift (0017 DR6).

- **DR2 — One live link per account, chosen expiry (30-day ceiling), hash only.**
  The link is 32 random bytes in base64url. Only its SHA-256 is stored in
  `demo_accounts.token_hash`; the raw token is shown once in the admin panel.
  Minting a new link overwrites the hash and expiry, so the previous link stops
  working at once. The admin sets the expiry in the create and replace forms as
  a date and time read as UTC; an empty field keeps the default of 24 hours.
  Amended by `0046_demo_link_expiry.sql`: the expiry must be in the future and
  at most 30 days from now, enforced in the database as well as in the app
  (originally a ceiling of 24 hours). A ticked "Never expires" box stores a
  live link with a null `token_expires_at` (amended by
  `0047_demo_never_expires.sql`); that link stays usable until the admin
  replaces it or deletes the account, and its cookie is a session cookie. An
  expired link leaves the account and its data in place.

- **DR3 — Token link sets a cookie; the proxy resolves it as the identity.**
  `/demo/<token>` (a route handler reachable without a session) checks the hash
  through `private.demo_access_session` as `app_user`, sets an httpOnly,
  `SameSite=Lax`, secure cookie holding the token with an expiry matching the
  link, and redirects to `/`. On every request `src/proxy.ts` resolves that
  cookie through the same function and forwards the demo account's verified id
  and email headers, exactly like a Supabase session. A live demo cookie takes
  precedence over a Supabase session in the same browser; signing out clears
  both cookies. An expired demo cookie is cleared and lands on `/demo/expired`.
  `robots.txt` disallows `/demo/`, every demo-path and demo-session response
  sends `X-Robots-Tag: noindex, nofollow` (the token exchange and the proxy set
  it; the expired page also has `robots: noindex` metadata), the app sends
  `Referrer-Policy: no-referrer`, and the redirect removes the token from the
  address bar. A crawler without a cookie jar therefore ends at `/sign-in`
  after the redirect and sees no demo page. This is a deliberate,
  narrow exception to the "no custom authentication system" rule (decision
  0005): it applies only to platform-admin-created demo accounts and does not
  change sign-in for any other account.

- **DR4 — Deleting a demo account is one admin action and only for demo accounts.**
  `private.delete_demo_account` refuses any user not on `demo_accounts`, then
  deletes the business's rows in foreign-key order, the business, the signup
  request if any, the demo row and the `auth.users` row in one transaction.
  Uploaded `attachments` bucket objects are not deleted by the database function;
  the seeded baseline has none, and an upload made during a demo is a documented
  limitation.

- **DR5 — The admin panel owns the controls.**
  `/admin/demos` creates accounts, lists link state and product count, makes or
  replaces a link, and deletes an account after a second confirmation step. It
  never lists a token or hash. Every read and write is a `SECURITY DEFINER`
  function with the same `is_platform_admin()` guard as the rest of the panel,
  and `demo_accounts` has RLS enabled with no table grants.

## Consequences

- A demo link is a bearer credential: whoever holds it can open the demo until it
  expires, is replaced, or the account is deleted. A link set to never expire
  is a standing credential until it is replaced or the account is deleted.
  Share it like a password.
- The token is exchanged for a cookie, so a client that does not keep cookies
  (most crawlers, plain scripts) can open the token URL but cannot browse further:
  its next request has no cookie and lands on `/sign-in`. This is intended for
  crawlers; a real visitor needs a browser that accepts first-party cookies.
- Demo accounts appear in the normal admin lists (Accounts, Businesses) and
  have no `signup_requests` row, so they never enter the review queue.
- The proxy pays one indexed database lookup per request that carries a demo
  cookie, and no Supabase call for that request.
- `0045`, `0046` and `0047` must be applied to hosted before the admin screen
  works there; the database tests for it run in `npm run test:db`.
