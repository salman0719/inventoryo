# Design Direction

The design chosen at Gate B and implemented in the app. The exploration brief and
the rejected directions were removed on 2026-12-22; Git history holds them, and
`docs/decisions/0006-gate-b-design.md` records the choice and its rationale.

## Selected direction

Direction C, compact and productive (decision 0006, approved 2026-11-21 and
revised to C the same day). It gives the product its own identity: a dark icon
rail, an accent used sparingly for selection and primary action, dense tables, and
a split view that keeps the detail panel beside the list.

## Structure

- Icon rail: brand tile, then seven sections with a glyph and short label —
  Dashboard, Products, Inventory, Suppliers, Purchase orders, Reports, Settings.
  The active section is marked with a lighter rail background and white text.
- Top bar: product search, the Cafe / Retail business switch, and the phone menu.
- Split view: the list pane plus a contextual detail panel on wide screens; the
  list takes the full width when nothing is selected.
- Dashboard: summary stats, a needs-attention list (out of stock first, then low,
  with on-order), then recent movements.
- Products and inventory: dense tables with a per-row action; selecting a row
  fills the panel instead of navigating away.
- Detail panels: key values, inline forms (record movement, receive per line,
  edit details), and compact history tables. On-hand is never typed directly.
- Purchase order panel: per-line ordered, received and outstanding, with one
  receive form pre-filled to outstanding and bounded by it.
- Secondary screens keep their own routes: stocktake and reorder are actions in
  the Inventory and Purchase orders headers; activity is a Reports tab.

## Design system

- **Colour.** Role tokens only: `ink`, `surface`, `line`, `accent`, `warning`,
  `danger`, `success`, `info`, `on-accent`, `scrim`. No raw palette utilities.
- **Type.** One family (Geist); dense table text at 13 px or more, small uppercase
  labels at 10.5 px or more, monospaced tabular numbers for quantities and money.
- **Spacing and radius.** Tight spacing by design; small radii on controls and
  panels; no shadows. Sticky headers and the phone sheet are the raised surfaces.
- **Tables.** Compact cell padding, sticky header, row hover, a selected row
  marked with an accent edge, numeric columns right aligned.
- **Status.** A dot plus a word, always. Colour reinforces the label, never
  replaces it.
- **Components.** Shared primitives in `src/components/ui/`: `Button`, `Field`
  (`Input`, `Select`, `Textarea`), `Checkbox`, `Badge`, `Notice`, `Table`,
  `PageHeader`. Shared patterns: detail panel, filter bar, empty states, `BrandMark`
  and `BrandLogo` in `src/components/brand.tsx`.
- **Responsive.** Below 900 px the detail panel becomes a full-width sheet with a
  pinned head, pinned actions and a visible close; tables scroll inside their
  frame; touch targets are at least 44 px. Below 600 px the rail becomes bottom
  tabs with a More sheet.
- **Accessibility.** Real buttons for every action, labels on every input,
  visible close controls, and focus returned to the originating row.

## Rejected

- Direction A as the base: safe and scannable, but it reads as a generic admin
  template and spends width on chrome rather than information.
- Direction B as the base: the card grid does not survive 160 products, and drawer
  and modal focus handling carries the highest accessibility risk.
