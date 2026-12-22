"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { NavPending } from "./nav-pending";
import { useModalSheet } from "./use-modal-sheet";

type Item = {
  href: string;
  label: string;
  /** The rail's abbreviation: short enough to fit 76px. */
  short: string;
  /** The bottom bar's label: one word that fits a quarter of a phone. */
  tab: string;
  /**
   * Routes that belong to this section but keep their own URL — Stocktake under
   * Inventory, Reorder under Purchase orders, Activity under Reports. The rail is
   * a map of the work, not of every workflow: a count, a reorder suggestion and
   * the audit log are steps inside a section, so they highlight it rather than
   * adding a tenth destination.
   */
  also?: string[];
  icon: ReactNode;
};

const iconProps = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

const ITEMS: Item[] = [
  {
    href: "/",
    label: "Dashboard",
    short: "Dash",
    tab: "Dash",
    icon: (
      <svg {...iconProps}>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
  },
  {
    href: "/products",
    label: "Products",
    short: "Prod",
    tab: "Products",
    icon: (
      <svg {...iconProps}>
        <path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5z" />
        <path d="M4 7.5 12 12l8-4.5M12 12v9" />
      </svg>
    ),
  },
  {
    href: "/inventory",
    label: "Inventory",
    short: "Inv",
    tab: "Stock",
    also: ["/stocktake"],
    icon: (
      <svg {...iconProps}>
        <path d="M4 6h16M4 12h16M4 18h10" />
      </svg>
    ),
  },
  {
    href: "/suppliers",
    label: "Suppliers",
    short: "Supp",
    tab: "Suppliers",
    icon: (
      <svg {...iconProps}>
        <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z" />
        <circle cx="7" cy="18" r="1.6" />
        <circle cx="17" cy="18" r="1.6" />
      </svg>
    ),
  },
  {
    href: "/purchase-orders",
    label: "Purchase orders",
    short: "POs",
    tab: "Orders",
    // Receipts are the paper an order produces, not a tenth destination.
    also: ["/reorder", "/receipts"],
    icon: (
      <svg {...iconProps}>
        <path d="M6 3h9l3 3v15H6z" />
        <path d="M9 9h6M9 13h6M9 17h3" />
      </svg>
    ),
  },
  {
    href: "/reports",
    label: "Reports",
    short: "Rep",
    tab: "Reports",
    also: ["/activity"],
    icon: (
      <svg {...iconProps}>
        <path d="M4 20h16" />
        <path d="M7 20v-6M12 20V7M17 20v-9" />
      </svg>
    ),
  },
  {
    href: "/settings",
    label: "Settings",
    short: "Set",
    tab: "Settings",
    icon: (
      <svg {...iconProps}>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" />
      </svg>
    ),
  },
];

function isActive(pathname: string, href: string): boolean {
  return href === "/"
    ? pathname === "/"
    : pathname === href || pathname.startsWith(`${href}/`);
}

/** A section is active on its own routes and on the workflows it owns. */
function isItemActive(pathname: string, item: Item): boolean {
  return (
    isActive(pathname, item.href) ||
    (item.also ?? []).some((href) => isActive(pathname, href))
  );
}

/**
 * The phone keeps three destinations plus More within thumb reach; the other four
 * live in the More sheet. Below 600px the old horizontal strip put 203px of its
 * 541px off-screen, so Purchase orders, Reports and Settings could not be reached
 * without guessing that it scrolled.
 */
const TAB_HREFS = ["/", "/products", "/inventory"];
const TABS = ITEMS.filter((item) => TAB_HREFS.includes(item.href));
const MORE = ITEMS.filter((item) => !TAB_HREFS.includes(item.href));

const moreIcon = (
  <svg {...iconProps}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
);

/**
 * The thumb bar is the lab's fuller variant of the rail block: 19px icons and
 * its 0.72em/500 label rather than the rail's 0.64em label, on a 50px tab. The
 * tiles are square, and the current one is underlined in `--rail-ink` — the
 * same light bar the rail draws down its edge, turned along the bottom because
 * the thumb bar has no edge to run down. Every tab keeps the 2px border, so the
 * icons and labels do not shift by 2px when the section changes.
 */
const tabClass = (active: boolean) =>
  `relative flex min-h-[50px] flex-1 flex-col items-center justify-center gap-0.5 border-b-2 px-0.5 py-[3px] text-[0.72em] leading-[1.45] font-medium tracking-[0.045em] uppercase transition-colors [&_svg]:h-[19px] [&_svg]:w-[19px] ${
    active
      ? "border-rail-ink bg-rail-active text-surface"
      : "border-transparent text-rail-ink"
  }`;

/**
 * Direction C navigation: a labelled dark rail from 600px up, and the bottom tab
 * bar below it. The rail keeps the Ledger label token; the thumb bar uses the
 * lab's 0.72em/500 label and 19px icons. Touch targets are at least 44px.
 */
export function AppNav() {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);

  /** Any dismissal moves focus back; following a section link does not. */
  function closeMore() {
    returnFocus.current = true;
    setMoreOpen(false);
  }

  // The dialog takes focus when it opens, keeps Tab inside, closes on Escape and
  // takes the page and both navs out of reach while it is up.
  const { sheetRef, onKeyDown } = useModalSheet(moreOpen, closeMore);

  // Closing puts focus back on the button that opened it. The hook's effects are
  // registered above, so its cleanup has already lifted the scroll lock and the
  // bar's `inert` by the time this body runs.
  useEffect(() => {
    if (moreOpen || !returnFocus.current) return;
    returnFocus.current = false;
    moreButtonRef.current?.focus();
  }, [moreOpen]);

  const moreActive = MORE.some((item) => isItemActive(pathname, item));

  return (
    <>
      <aside
        inert={moreOpen}
        className="app-chrome fixed inset-y-0 left-0 z-40 hidden w-[76px] flex-col bg-rail min-[600px]:flex"
      >
        <Link
          href="/"
          className="relative flex h-[52px] shrink-0 items-center justify-center"
          aria-label="inventoryo home"
        >
          <BrandMark size={32} />
          <NavPending />
        </Link>
        <nav aria-label="Primary" className="flex flex-1 flex-col gap-0.5 py-2">
          {ITEMS.map((item) => {
            const active = isItemActive(pathname, item);
            return (
              // Hover and the current section share the fill, so the current
              // one also carries the ledger rail's 2px light bar down its left
              // edge; without it a hovered item and the page you are on look
              // the same.
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-[58px] flex-col items-center justify-center gap-1 text-rail-ink transition-colors hover:bg-rail-active hover:text-surface ${
                  active
                    ? "bg-rail-active text-surface shadow-[inset_2px_0_0_var(--rail-ink)]"
                    : ""
                }`}
              >
                <span aria-hidden>{item.icon}</span>
                <span aria-hidden className="text-label uppercase opacity-80">
                  {item.short}
                </span>
                {/* The rail is too narrow for full labels, but a screen reader
                    must hear "Purchase orders", not "POs". */}
                <span className="sr-only">{item.label}</span>
                <NavPending />
              </Link>
            );
          })}
        </nav>
      </aside>

      <div
        inert={moreOpen}
        className="app-chrome fixed inset-x-0 bottom-0 z-40 min-[600px]:hidden"
      >
        <nav
          aria-label="Primary"
          className="flex items-stretch gap-0.5 bg-rail px-1.5 pt-1 pb-[calc(4px_+_env(safe-area-inset-bottom))]"
        >
          {TABS.map((item) => {
            const active = isItemActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={tabClass(active)}
              >
                <span aria-hidden>{item.icon}</span>
                <span aria-hidden className="whitespace-nowrap">
                  {item.tab}
                </span>
                <span className="sr-only">{item.label}</span>
                <NavPending />
              </Link>
            );
          })}
          <button
            ref={moreButtonRef}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            aria-current={moreActive ? "true" : undefined}
            onClick={() => setMoreOpen(true)}
            className={tabClass(moreActive)}
          >
            <span aria-hidden>{moreIcon}</span>
            <span aria-hidden>More</span>
            <span className="sr-only">More sections</span>
          </button>
        </nav>
      </div>

      {/*
        Mounted even while closed: the sheet has to be in the document before
        and after the toggle for the 220ms slide to run in both directions, the
        same as the prototype. `inert` and `aria-hidden` put the closed sheet
        and its scrim out of the tab order and the accessibility tree, so the
        mount is only for the transition. The easing is CSS `ease`, again the
        prototype's: `ease-out` covers a quarter of the distance in its first
        frame, which reads as the sheet starting halfway up rather than at the
        bottom.
      */}
      <div
        inert={!moreOpen}
        aria-hidden={!moreOpen}
        className="pointer-events-none fixed inset-0 z-50 overflow-clip min-[600px]:hidden"
      >
        <button
          type="button"
          aria-label="Close menu"
          onClick={closeMore}
          className={`absolute inset-0 bg-scrim transition-opacity duration-[180ms] ease-[cubic-bezier(0.25,0.1,0.25,1)] motion-reduce:transition-none ${
            moreOpen ? "pointer-events-auto opacity-100" : "opacity-0"
          }`}
        />
        <div
          ref={sheetRef}
          role="dialog"
          aria-modal="true"
          aria-label="More"
          tabIndex={-1}
          onKeyDown={onKeyDown}
          className={`absolute inset-x-0 bottom-0 rounded-t-2xl border-t border-line bg-surface shadow-lg outline-none transition-transform duration-[220ms] ease-[cubic-bezier(0.25,0.1,0.25,1)] motion-reduce:transition-none ${
            moreOpen
              ? "pointer-events-auto translate-y-0"
              : "translate-y-[105%]"
          }`}
        >
          <div
            aria-hidden
            className="mx-auto mt-2 h-1 w-9 rounded-full bg-line"
          />
          <div className="flex items-center gap-3 px-3 pt-2 pb-1">
            <h2 className="text-[14px] font-semibold">More</h2>
            <Button type="button" onClick={closeMore} className="ml-auto">
              Close
            </Button>
          </div>
          <nav
            aria-label="More sections"
            className="flex flex-col px-3 pb-[calc(12px_+_env(safe-area-inset-bottom))]"
          >
            {MORE.map((item) => {
              const active = isItemActive(pathname, item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMoreOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-[48px] items-center gap-3 border-b border-line text-[13px] last:border-b-0 ${
                    active ? "text-accent" : "text-ink"
                  }`}
                >
                  <span aria-hidden className="text-ink-muted">
                    {item.icon}
                  </span>
                  {item.label}
                  {active ? (
                    <span className="ml-auto text-[11px] text-ink-muted">
                      Current
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </>
  );
}
