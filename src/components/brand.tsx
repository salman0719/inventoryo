/**
 * The inventoryo brand: the Restock mark and the lowercase wordmark.
 *
 * The mark is the accent tile with two shelf levels and an arrow dropping into the
 * empty slot. Every colour comes from role tokens — accent for the tile,
 * on-accent for the glyph — and the wordmark inherits `currentColor`, so the same
 * lockup sits on a light surface, on the ink rail, and in reversed form without a
 * second asset.
 *
 * Both parts are decorative: the link or heading that carries them has its own
 * accessible name. The wordmark is live text in the app's own Geist Bold, the face
 * it was outlined from in the brand kit; keep it lowercase and do not add a
 * tracking or weight of its own.
 */

/** The tile-only mark. 32 px in the rail, 24 px beside the wordmark. */
export function BrandMark({
  size = 32,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      aria-hidden="true"
      className={className}
    >
      <rect width="32" height="32" rx="7" className="fill-accent" />
      <rect
        x="5.2"
        y="15.2"
        width="5.4"
        height="6.8"
        rx="1.4"
        className="fill-on-accent"
      />
      <rect
        x="12.2"
        y="12.4"
        width="5.4"
        height="9.6"
        rx="1.4"
        className="fill-on-accent"
      />
      <rect
        x="21.4"
        y="8"
        width="2.8"
        height="8"
        rx="1.4"
        className="fill-on-accent"
      />
      <path
        d="M19.2 13.4 L22.8 17.6 L26.4 13.4"
        fill="none"
        strokeWidth={2.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-on-accent"
      />
      <rect
        x="4"
        y="24.1"
        width="24"
        height="2.6"
        rx="1.3"
        className="fill-on-accent"
      />
    </svg>
  );
}

/**
 * The horizontal lockup: tile on the left, wordmark centred on it. The text size
 * comes from `className` (a `text-[17px]` on the top bar, `text-[15px]` in the
 * admin header); the gap scales with it.
 */
export function BrandLogo({
  tile = 24,
  className,
}: {
  tile?: number;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-[0.44em] leading-none ${
        className ?? ""
      }`}
    >
      <BrandMark size={tile} className="shrink-0" />
      <span className="font-bold tracking-[-0.03em]">inventoryo</span>
    </span>
  );
}
