# 0026 The app is inventoryo, and its mark is Restock

- **Date:** 2026-12-22
- **Status:** Accepted and implemented on `feat/inventoryo-brand`. Amended by
  `docs/decisions/0028-inventyo-rename.md` (2026-12-25): the app is inventyo; the
  mark, colours and placements are unchanged.
- **Relates to:** `docs/decisions/0009-mobile-navigation.md` (DC3 mark and
  wordmark), `src/components/brand.tsx`, `src/app/layout.tsx`,
  `public/manifest.webmanifest`, `local/brand-inventoryo/` (untracked kit).

## Context

The app has been called “Stk” in the rail, the phone header, the auth and
invite cards, the admin header, page titles and the error copy, while the package
was still `saas-shell-starter`. The product name is now **inventoryo**. A brand kit
was built in the local sandbox with twelve mark concepts on one accent tile, and
the Restock mark (Option K) was chosen.

## Decisions

- **DR1 — Name.** The name is **inventoryo**, lowercase, one word. It is the
  package name, the page title suffix (`… — inventoryo`; the root title is
  `inventoryo — inventory`), the manifest name, the screen-reader home label
  (`inventoryo home`) and the error and not-found copy.
- **DR2 — Mark.** The chosen glyph is Restock: two shelf levels, an up-right
  arrow (stock) dropping into the empty slot, and a shelf line under them. Drawn
  on the 32 grid: tile radius 7, blocks 5.4 wide at 1.4 radius, arrow stem 2.8,
  shelf 2.6 high at 1.3 radius. On the app it is the accent tile with the glyph in
  `on-accent`; the colours are existing role tokens, no new palette.
- **DR3 — Wordmark.** The app uses live text in its own Geist Bold at −0.03em
  tracking, lowercase, beside a 24 px tile (`BrandLogo`); the kit exports the same
  wordmark outlined to paths for use outside the app.
- **DR4 — Placements.**
  - Desktop rail: the 32 px tile alone at the top, as the home link.
  - Phone header: the horizontal lockup, tile 24, wordmark 17 px, as the home
    link; the same lockup heads the sign-in, register, invite, join and
    awaiting-approval cards in place of the old “Stk · Inventory” text pair.
  - Admin header: the lockup at tile 20, wordmark 15 px, followed by the “Admin”
    label.
  - Browser and home screen: `src/app/favicon.ico` (16 + 32), `src/app/icon.svg`,
    `src/app/apple-icon.png` (180, full-bleed accent), and
    `public/manifest.webmanifest` with 192, 512 and maskable 512 icons under
    `public/icons/`. The proxy matcher lets `manifest.webmanifest` through so it
    is readable signed out, like `robots.txt`.
- **DR5 — Receipts unchanged.** The receipt letterhead stays the business's own
  logo or wordmark (0006/0008). The inventoryo mark never prints on a customer
  receipt.

## Consequences

- One component, `src/components/brand.tsx`, owns the mark and the lockup, so a
  later glyph change is one file plus the exported icons.
- The proxy matcher has one more signed-out exception (`manifest.webmanifest`);
  the existing comment now names it with `robots.txt`.
- The `io` kit in `local/brand-inventoryo/assets/` still holds the earlier `io`
  mark; the Restock assets that ship are the ones `export-restock.mjs` writes to
  `public/icons`, `public/manifest.webmanifest` and `src/app/`.
- Checks on this change: `npm run check` 0, `npm run test` 424/424 in 59 files,
  `npm run build` 0, `npm run secrets:check` 0. `/sign-in` was viewed at 1280 and
  390 px with the lockup and title “Sign in — inventoryo”; the icon, favicon and
  manifest URLs answered 200 without a redirect. Signed-in screens (rail tile,
  phone header, admin header) were not viewed in a browser because the local
  Supabase stack was not running; their markup is covered by the unit tests that
  render the navigation.

## Rejected alternatives

- **Reuse the earlier `io` mark.** It was the first kit concept, but the name
  asked for a mark that says stock rather than I/O letters; Restock was picked
  from the twelve concepts compared in `local/brand-inventoryo/alternatives.html`.
- **Ship the outlined wordmark inside the app headers.** The outlined paths would
  add weight to every page for no visual gain while Geist is self-hosted through
  `next/font`; the kit keeps outlines for use outside the app.
- **Keep “Inventory” beside the lockup on auth cards.** The wordmark already
  carries the name; the eyebrow repeated it and competed with the card heading.
