import { NoBusinessNotice } from "@/components/no-business-notice";
import { PageHeader } from "@/components/page-header";
import { BusinessProfileForm } from "@/components/settings/business-profile-form";
import { DocumentSettings } from "@/components/settings/document-settings";
import { TeamCard } from "@/components/settings/team-card";
import { ButtonLink } from "@/components/ui/button";
import { labelClass } from "@/components/ui/field";
import { getActiveBusiness } from "@/lib/businesses";
import { getDocumentSettings } from "@/lib/document-settings";
import { listInvites } from "@/lib/invites";
import { listMembers } from "@/lib/members";
import { signPhotoPaths } from "@/lib/order-photos";
import { canImport, canManageTeam } from "@/lib/permissions";
import { getSessionUser } from "@/lib/session";

/**
 * Settings, as cards rather than one flat `<dl>`.
 *
 * The profile card holds the only control on the screen: the business name. Type
 * and currency stay here as facts, not disabled inputs, because neither is a change
 * a form can make — the type decides which lists the screen offers, and the currency
 * would relabel every stored amount without converting it. There is no timezone
 * field because the business has no timezone column.
 *
 * The import card keeps its own header and actions; like the lab's settings grid it
 * sits in the narrower second column on a desktop and under the profile on a phone.
 *
 * Branding and receipt options are the document settings (S6): their own pair of
 * cards with a live letterhead beside them, because the mark and the paper are one
 * decision but the logo outlives any single receipt.
 */
export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user) return null;

  const { active } = await getActiveBusiness(user.id);
  if (!active) return <NoBusinessNotice />;

  const canManage = canManageTeam(active.role);
  const members = await listMembers(user.id, active.id);
  // Links are the owner's; the list function refuses anyone else, so it is not
  // called for them at all.
  const invites = canManage ? await listInvites(user.id, active.id) : [];

  // The logo preview is signed per request like every other private object: the
  // stored path is what the business owns, the URL is what this render may show.
  const settings = await getDocumentSettings(user.id, active.id);
  const signed = settings.logoPath
    ? await signPhotoPaths([settings.logoPath])
    : new Map<string, string>();
  const logoUrl = settings.logoPath
    ? (signed.get(settings.logoPath) ?? null)
    : null;

  const factClass = "rounded border border-line bg-surface px-3 py-2";

  return (
    <section className="flex flex-col gap-4">
      <PageHeader
        title="Settings"
        summary="Business profile, receipts and imports."
      />

      <div className="grid items-start gap-4 min-[900px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section
          aria-labelledby="profile-heading"
          className="rounded border border-line bg-panel"
        >
          <header className="border-b border-line px-3 py-2">
            <h2 id="profile-heading" className="text-[13px] font-semibold">
              Business profile
            </h2>
            <p className="text-[11px] text-ink-muted">
              Who this business is across the app.
            </p>
          </header>

          <div className="flex flex-col gap-3 px-3 py-3">
            <BusinessProfileForm
              name={active.name}
              canEdit={active.role === "owner"}
            />

            <dl className="grid grid-cols-1 gap-2 min-[600px]:grid-cols-2">
              <div className={factClass}>
                <dt className={labelClass}>Type</dt>
                <dd className="text-[13px] font-medium capitalize">
                  {active.businessType}
                </dd>
              </div>
              <div className={factClass}>
                <dt className={labelClass}>Currency</dt>
                <dd className="font-mono text-[13px] font-medium">
                  {active.currencyCode}
                </dd>
              </div>
              <div className={`${factClass} min-[600px]:col-span-2`}>
                <dt className={labelClass}>Business id</dt>
                <dd className="truncate font-mono text-[11px] text-ink-muted">
                  {active.id}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <section
          aria-labelledby="import-heading"
          className="rounded border border-line bg-panel"
        >
          <header className="border-b border-line px-3 py-2">
            <h2 id="import-heading" className="text-[13px] font-semibold">
              Import and export
            </h2>
            <p className="text-[11px] text-ink-muted">
              Bring products or suppliers in from a CSV, or download the
              template that matches the import exactly.
            </p>
          </header>
          <div className="flex flex-wrap items-center gap-2 px-3 py-3">
            {canImport(active.role) ? (
              <>
                <ButtonLink href="/import">Import products</ButtonLink>
                <ButtonLink href="/import?kind=suppliers">
                  Import suppliers
                </ButtonLink>
                <span className="text-[11px] text-ink-muted">
                  Supplier export and the round-trip follow in the next slice.
                </span>
              </>
            ) : (
              <p className="text-[12px] text-ink-muted">
                Imports are limited to the owner: the file carries prices.
              </p>
            )}
          </div>
        </section>
      </div>

      <DocumentSettings
        businessName={active.name}
        settings={settings}
        logoUrl={logoUrl}
        canEdit={active.role === "owner"}
      />

      <TeamCard members={members} canManage={canManage} invites={invites} />

      <p className="max-w-[60ch] text-[12px] text-ink-muted">
        Type and currency are fixed: changing the currency would relabel every
        stored amount without converting it.
      </p>
    </section>
  );
}
