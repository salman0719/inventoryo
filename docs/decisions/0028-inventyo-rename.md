# 0028 The app is inventyo

- **Date:** 2026-12-25
- **Status:** Accepted and implemented on `main`.
- **Amends:** `docs/decisions/0026-inventoryo-brand.md` (name only),
  `docs/decisions/0009-mobile-navigation.md` (name only).
- **Relates to:** `src/components/brand.tsx`, `src/app/layout.tsx`,
  `public/manifest.webmanifest`, `src/lib/demo-input.ts`,
  `db/migrations/0048_demo_email_domain.sql`,
  `docs/decisions/0008-gate-d-approval.md` (hosted origins).

## Context

The brand was **inventoryo** (decision 0026), the GitHub repository and Vercel
origin were moved from `inventory-test`/`inventory-stage` to `inventoryo`, and
then to `inventyo` on 2026-12-25. The product name on every screen, in the
manifest, the package, the demo cookie and the demo email domain now follows it.

## Decisions

- **DR1 — Name.** The name is **inventyo**, lowercase, one word, as in 0026 DR1.
  It is the package name, the page title suffix (`… — inventyo`; the root title is
  `inventyo — inventory`), the manifest name, the screen-reader home label
  (`inventyo home`) and the error and not-found copy.
- **DR2 — Mark and placements unchanged.** The Restock mark, colours, wordmark
  style (live Geist Bold, −0.03 em, lowercase), sizes and placements are as in
  0026 DR2–DR4. The shipped icons contain no text, so no asset is rebuilt. The
  wordmark is live text, so the rename is one string in `src/components/brand.tsx`.
- **DR3 — Demo cookie.** `DEMO_COOKIE` is now `inventyo_demo`. A browser that
  holds the old `inventoryo_demo` cookie is not recognised and is sent to
  sign-in; an existing demo link must be opened again to set the new cookie.
- **DR4 — Demo account email domain.** New demo accounts use
  `demo-<12 hex>@demo.inventyo.invalid`. Migration `0048` replaces
  `private.create_demo_account` with the same function and guards, only the domain
  changed; applied migrations `0045`–`0047` are not edited. Existing demo accounts
  keep their stored `@demo.inventoryo.invalid` address, which is an inert
  sign-in identity that the app never matches on.
- **DR5 — Hosted names.** The GitHub repository is `salman0719/inventyo`, the
  Vercel origin is `https://inventyo.vercel.app`, and the Supabase Auth Site URL
  and redirect allowlist use that origin (the owner made those dashboard changes).
  `APP_URL` in Vercel uses it too. The old `inventoryo.vercel.app` origin is
  deleted after the new deployment is verified. The local Supabase
  `project_id` stays `inventory-test`: it only names the local stack.
- **DR6 — Sandbox not changed.** The untracked `local/brand-inventoryo/` kit still
  carries the `inventoryo` text and its outlined wordmark. It is sandbox material
  and none of it ships; the in-app wordmark does not read from it.

## Consequences

- A rename touches the wordmark string, 13 page titles and two copy lines, the
  manifest, `package.json` and `package-lock.json`, the cookie constant and its
  unit test, and the demo email domain and its database test.
- Checks on this change: `npm run lint` 0 errors (4 warnings in the ignored
  `.github/modernize/.runtime/` tooling file), `npm run typecheck` 0,
  `npm run format:check` fails only on the same ignored tooling file (every
  changed file passes Prettier), `npm run test` 442/442 in 60 files,
  `npm run build` 0, `npm run secrets:check` ok. `npm run test:db` was not run
  (Docker was not running), so migration `0048` has not yet been applied locally
  or hosted. `/inventyo.vercel.app/sign-in` served the app before this commit.
- Rollback of the cookie or email domain needs a new change, not an edit of `0048`.
