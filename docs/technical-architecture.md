# Technical Architecture

## Preferred stack

- Next.js + TypeScript
- Tailwind CSS + shadcn/ui
- Supabase PostgreSQL
- Supabase Auth
- Supabase Storage
- Vercel
- GitHub

Keep the architecture simple and maintainable for a small team.

## Application shape

- Next.js application for UI and server-side operations.
- Supabase PostgreSQL as the primary data store.
- Supabase Auth for sign-in and session management.
- Supabase RLS for tenant/business data isolation.
- Supabase Storage for images and optional attachments.
- Vercel for hosting and preview deployments.

Do not add a separate API server unless a concrete need emerges. Prefer server actions or route handlers for privileged and transactional operations, with clear boundaries.

## Authentication

Application requirements:

- Email/password sign-in.
- Self-service registration, held for manual approval: a registration creates a
  request, and only approval creates the business and its owner membership
  (`docs/decisions/0012-registration-and-approval.md`).
- A platform admin reviews registrations. This is not a tenant role and never
  appears in a business's own screens.
- Logout.
- Password reset.
- Persistent sessions.
- Protected application routes.
- User-to-business membership association.
- Business selector for switching active business.

Do not implement social sign-in, MFA, granular permissions, emailed invitations, or enterprise SSO initially. The three tenant roles (owner, staff, viewer) and attaching a person from the platform-admin panel are built; see `docs/decisions/0018-staff-and-roles.md`.
Google OAuth is the first social option if one is asked for; SAML SSO needs a paid
Supabase plan and per-customer configuration. Both are deferred (decision 0012, D8).

Do not create a custom authentication system. Do not add Better Auth alongside Supabase Auth.

### Demo access links

Platform-admin-created demo accounts open through a token link with a chosen
expiry (default one day, at most 30 days, or no expiry when chosen) instead of
sign-in
(`docs/decisions/0027-demo-accounts.md`). `/demo/<token>` exchanges a
live token for an httpOnly cookie; `src/proxy.ts` resolves that cookie through
`private.demo_access_session` as `app_user` and forwards the demo user's id and
email headers like a verified Supabase session. A live demo cookie takes
precedence over a Supabase session in the same browser, the cookie expires with
the link, and sign-out clears it. This is the only custom session path and it
applies to demo accounts alone.

### Where the session is verified

`src/proxy.ts` verifies the access token once per request — locally against the
project's published JWKS, falling back to `supabase.auth.getUser()` when local
verification cannot decide — and forwards the result to the app as request headers
(`x-verified-user-id`, and a percent-encoded `x-verified-user-email` when the
session carries one). Server Components, route handlers and Server Actions read
that through `getSessionUser()` instead of calling Supabase again, so a navigation
pays for one auth check, not two.

That makes the proxy the single gate, so it owns three rules: it overwrites the
headers on every request it handles and never forwards a browser-supplied value;
the render path fails closed when they are absent (`src/lib/verified-session.ts`);
and every tenant query still takes its user id from that verified session, never
from the client. Do not add an independent second verification inside pages. A new
route that must bypass the proxy needs its own check.

## Storage

Use Supabase Storage rather than introducing UploadThing at this stage.

One private bucket, `attachments`, holds what the app stores today:

- purchase-order and delivery photos: `{business_id}/purchase-orders/{order_id}/{uuid}.{jpg|png|webp}`
- the business letterhead logo: `{business_id}/branding/logo-{uuid}.{png|webp}`

Product images (`products.image_path`) are not built yet; if added, they get their
own private bucket and tenant policy.

Guidance:

- Store object paths and metadata in Postgres, not image binaries.
- Use public access only for assets that are intentionally public.
- Use private buckets and signed URLs for private documents.
- Validate file type and size.
- Handle upload progress, failure, retry, preview, replacement, and deletion.
- Enforce business ownership in storage policies.
- Do not build attachment handling until a real workflow needs it.

## Environments

At minimum:

- Local development on local Supabase (`npm run db:start`; needs Docker).
- Hosted Supabase project.
- Vercel stage deployment (`https://inventoryo.vercel.app`).
- A public production deployment only after approval.

Use separate environment variables. Never commit secrets. Provide `.env.example`.

## Business isolation

Every tenant-owned table should include `business_id` or have an unambiguous relationship to a tenant-owned parent.

RLS policies must ensure a user can only access businesses they are a member of. The active business ID in the UI is not a security boundary.

Add tests or explicit verification steps for cross-business access attempts.

## Server-side integrity

Use server-side validation and database constraints. Critical multi-row operations must be transactional.

For stock receiving, use a Postgres function/RPC or another transaction-safe server-side mechanism. Do not expose a privileged service key to the client.

## Observability and operations

For the application:

- Useful server logs for errors.
- Clear UI error messages.
- Basic audit/movement history for inventory.
- Repeatable database migrations and seed data.
- A documented reset procedure.

Avoid adding paid monitoring or analytics until approved.
