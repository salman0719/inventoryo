import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { Button, ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Input, labelClass } from "@/components/ui/field";
import { formatDay, listBusinesses, type BusinessSummary } from "@/lib/admin";
import { parseAdminSearch } from "@/lib/admin-input";
import { getSessionUser } from "@/lib/session";

export const metadata: Metadata = { title: "Businesses — Admin — inventoryo" };

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Every business as counts and its owner — deliberately not as a way in. There is no
 * link from here into a tenant's catalogue, prices or ledger; the admin panel's job is
 * to know a business exists and how big it is, not to read its books.
 */
export default async function BusinessesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const search = parseAdminSearch(params.q);

  const user = await getSessionUser();
  if (!user) return null;

  const rows = await listBusinesses(user.id, search);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        size="lg"
        title="Businesses"
        summary={
          <>
            {rows.length} {rows.length === 1 ? "business" : "businesses"}
            {search ? " match this search" : ""}
          </>
        }
      />

      <form
        method="get"
        action="/admin/businesses"
        className="flex flex-wrap items-end gap-2 rounded border border-line bg-panel px-3 py-2.5"
      >
        <label className="flex min-w-[220px] flex-1 flex-col gap-1">
          <span className={labelClass}>Search</span>
          <Input
            type="search"
            name="q"
            defaultValue={search}
            maxLength={80}
            placeholder="Business name"
          />
        </label>
        <Button type="submit" variant="primary">
          Search
        </Button>
        {search ? (
          <ButtonLink href="/admin/businesses" variant="ghost">
            Clear
          </ButtonLink>
        ) : null}
      </form>

      {rows.length === 0 ? (
        <Notice title="No businesses match">
          Search a full or partial business name.
        </Notice>
      ) : (
        <ul className="divide-y divide-line rounded border border-line bg-surface">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-col gap-1 px-3 py-2.5">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="text-[13px] font-medium">{row.name}</span>
                <span className="text-[11px] text-ink-faint">
                  {typeLabel(row)}
                </span>
                <span className="ml-auto text-[11px] text-ink-faint">
                  since {formatDay(row.createdAt)}
                </span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-ink-muted">
                <Figure label="products" value={row.products} />
                <Figure label="open orders" value={row.openOrders} />
                <Figure label="members" value={row.members} />
                <span className="text-ink-faint">
                  {row.ownerEmail ?? "no owner"}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function typeLabel(row: BusinessSummary): string {
  return row.businessType === "cafe"
    ? "Café or restaurant"
    : row.businessType === "retail"
      ? "Retail shop"
      : "Something else";
}

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <span>
      {label} <b className="font-mono font-medium text-ink">{value}</b>
    </span>
  );
}
