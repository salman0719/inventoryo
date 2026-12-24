import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DemoAccountsPanel } from "@/components/admin/demo-accounts";
import { PageHeader } from "@/components/page-header";
import { listDemoAccounts } from "@/lib/demos";
import { getSessionUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Demo accounts — Admin — inventoryo",
};

type SearchParams = Record<string, string | string[] | undefined>;

const ERROR_COPY: Record<string, string> = {
  "not-admin": "That action needs a platform admin account.",
  missing: "That demo account no longer exists. Reload the page.",
  invalid: "The request could not be read. Reload and try again.",
  failed: "That did not save. Try again.",
};

function single(params: SearchParams, key: string): string {
  const value = params[key];
  return typeof value === "string" ? value : "";
}

/**
 * Demo accounts: a business with the bundled demo data that opens through a
 * token link with a chosen expiry, or no expiry, instead of a sign-in (decision
 * 0027).
 *
 * The page lists what exists and when each link ends, never a token: only the
 * hash is stored, so a link is shown once, when it is made or replaced. Deleting
 * an account removes its data, business and auth account in one transaction.
 */
export default async function DemoAccountsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const done = single(params, "done");
  const error = single(params, "error");

  const user = await getSessionUser();
  if (!user) return null;

  const accounts = await listDemoAccounts(user.id);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        size="lg"
        title="Demo accounts"
        summary={
          <>
            {accounts.length}{" "}
            {accounts.length === 1 ? "demo account" : "demo accounts"}
          </>
        }
      />

      <p className="max-w-[80ch] text-[11.5px] text-ink-faint">
        A demo account opens a pre-filled business through a private link
        instead of a sign-in. A link expires after 24 hours unless you set the
        time, up to 30 days, or tick Never expires. A link that never expires
        stays live until you replace it or delete the account. The account stays
        until you delete it, so you can make a new link later without recreating
        the data.
      </p>

      {done === "deleted" ? (
        <Banner tone="success">
          Demo account deleted. Its business, data and account are gone.
        </Banner>
      ) : null}
      {error !== "" ? (
        <Banner tone="danger">{ERROR_COPY[error] ?? ERROR_COPY.failed}</Banner>
      ) : null}

      <DemoAccountsPanel accounts={accounts} />
    </div>
  );
}

function Banner({
  tone,
  children,
}: {
  tone: "success" | "danger";
  children: ReactNode;
}) {
  const className =
    tone === "success"
      ? "border-success-soft bg-success-soft text-success"
      : "border-danger-soft bg-danger-soft text-danger";
  return (
    <p
      role="status"
      className={`rounded border px-3 py-2 text-[12px] ${className}`}
    >
      {children}
    </p>
  );
}
