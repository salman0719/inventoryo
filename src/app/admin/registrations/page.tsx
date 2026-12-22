import type { Metadata } from "next";
import Link from "next/link";
import { StatusChip } from "@/components/admin/status-chip";
import { PageHeader } from "@/components/page-header";
import { Button, ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Input, Select, labelClass } from "@/components/ui/field";
import { formatDay, listRegistrations, waitingLabel } from "@/lib/admin";
import { parseRegistrationFilter } from "@/lib/admin-input";
import { getSessionUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Registrations — Admin — inventoryo",
};

type SearchParams = Record<string, string | string[] | undefined>;

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "pending", label: "Waiting" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

/**
 * The queue and its history. Filter state lives in the URL, so a link to "the
 * rejections" or a search for an address is shareable and survives a reload. The
 * filter is parsed (`parseRegistrationFilter`) before it reaches SQL.
 */
export default async function RegistrationsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const filter = parseRegistrationFilter({
    status: params.status,
    q: params.q,
  });

  const user = await getSessionUser();
  if (!user) return null;

  const rows = await listRegistrations(user.id, filter);
  const filtered = filter.status !== "all" || filter.search !== "";
  const waiting = rows.filter((row) => row.status === "pending").length;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        size="lg"
        title="Registrations"
        summary={
          <>
            {rows.length} {rows.length === 1 ? "registration" : "registrations"}
            {filter.status === "all" && !filtered && waiting > 0
              ? ` · ${waiting} waiting`
              : ""}
          </>
        }
      />

      <form
        method="get"
        action="/admin/registrations"
        className="flex flex-wrap items-end gap-2 rounded border border-line bg-panel px-3 py-2.5"
      >
        <label className="flex flex-col gap-1">
          <span className={labelClass}>Status</span>
          <Select
            name="status"
            defaultValue={filter.status}
            className="min-[600px]:w-auto"
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </label>

        <label className="flex min-w-[200px] flex-1 flex-col gap-1">
          <span className={labelClass}>Search</span>
          <Input
            type="search"
            name="q"
            defaultValue={filter.search}
            maxLength={80}
            placeholder="Name, email or business"
          />
        </label>

        <Button type="submit" variant="primary">
          Filter
        </Button>
        {filtered ? (
          <ButtonLink href="/admin/registrations" variant="ghost">
            Clear
          </ButtonLink>
        ) : null}
      </form>

      {rows.length === 0 ? (
        <Notice
          title={filtered ? "No registrations match" : "No registrations yet"}
        >
          {filtered
            ? "Clear the filters, or search for a different name, address or business."
            : "Every self-service registration appears here once the applicant confirms their address."}
        </Notice>
      ) : (
        <ul className="divide-y divide-line rounded border border-line bg-surface">
          {rows.map((row) => (
            <li key={row.id}>
              <Link
                href={`/admin/registrations/${row.id}`}
                className="flex flex-col gap-1 px-3 py-2.5 hover:bg-panel"
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-[13px] font-medium">
                    {row.businessName}
                  </span>
                  <StatusChip status={row.status} />
                  <span className="ml-auto text-[11px] text-ink-faint">
                    {row.status === "pending"
                      ? `waiting ${waitingLabel(row.createdAt)}`
                      : row.decidedAt
                        ? `decided ${formatDay(row.decidedAt)}`
                        : `filed ${formatDay(row.createdAt)}`}
                  </span>
                </div>
                <div className="truncate text-[11.5px] text-ink-muted">
                  {row.fullName} · {row.email}
                  {row.emailConfirmed ? "" : " · address not confirmed"}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
