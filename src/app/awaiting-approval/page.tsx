import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { signOut } from "@/app/(app)/actions";
import { BrandLogo } from "@/components/brand";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { isPlatformAdmin } from "@/lib/admin";
import { getSessionUser } from "@/lib/session";
import { getSignupRequest } from "@/lib/signup";

export const metadata: Metadata = { title: "Awaiting approval — inventoryo" };

/**
 * The screen a signed-in account sees before a business exists for it.
 *
 * `(app)/layout.tsx` sends a user with no membership here, so this is the one place
 * that has to explain the wait. The request row is read through the applicant's own
 * RLS policy; nobody else's registration is visible from here.
 *
 * A platform reviewer also has no business — on purpose — but nothing to wait for.
 * They are given the queue instead of an invitation to register, and the admin check
 * is only read when there is no request, so an applicant never pays for it.
 */
export default async function AwaitingApprovalPage() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");

  const request = await getSignupRequest(user.id);
  const reviewer = request === null && (await isPlatformAdmin(user.id));

  return (
    <main className="flex min-h-dvh items-center justify-center bg-panel px-4 py-10">
      <div className="w-full max-w-[460px]">
        <div className="mb-3">
          <BrandLogo tile={24} className="text-[17px]" />
        </div>

        <div className="rounded border border-line bg-surface p-5">
          {reviewer ? (
            <>
              <PageHeader
                size="sm"
                title="This account reviews registrations"
                description={`${user.email} is on the platform admin list, so it has no business of its own. The review queue is where registrations are approved, attached or rejected.`}
              />
              <Link
                href="/admin"
                className="control mt-4 inline-flex items-center rounded bg-accent px-3 text-[12px] font-semibold text-on-accent"
              >
                Open the review queue
              </Link>
            </>
          ) : request?.status === "pending" ? (
            <>
              <PageHeader
                size="sm"
                title="Waiting for approval"
                description={
                  <>
                    Your account is created and your email is confirmed. We are
                    checking{" "}
                    <span className="font-medium text-ink">
                      {request.businessName}
                    </span>{" "}
                    before it opens; there is nothing else you need to do.
                  </>
                }
              />

              <dl className="mt-4 rounded border border-line bg-panel px-3 py-2.5 text-[12px]">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-ink-muted">Requested</dt>
                  <dd className="font-medium">
                    {request.createdAt.toLocaleDateString("en-AU", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </dd>
                </div>
                <div className="mt-1.5 flex items-baseline justify-between gap-3">
                  <dt className="text-ink-muted">Account</dt>
                  <dd className="truncate font-medium">{user.email}</dd>
                </div>
                <div className="mt-1.5 flex items-baseline justify-between gap-3">
                  <dt className="text-ink-muted">Status</dt>
                  <dd className="font-medium text-warning">In review</dd>
                </div>
              </dl>

              <p className="mt-3 text-[11px] text-ink-faint">
                Reload this page after we have approved it. We will use the
                address above if we need to ask anything.
              </p>
            </>
          ) : request?.status === "rejected" ? (
            <>
              <PageHeader
                size="sm"
                title="This account was not approved"
                description={
                  <>
                    We could not open{" "}
                    <span className="font-medium text-ink">
                      {request.businessName}
                    </span>{" "}
                    for this account. Nothing has been created, and there is no
                    data to remove.
                  </>
                }
              />
              {request.adminNote ? (
                <p className="mt-3 rounded border border-line bg-panel px-2.5 py-2 text-[12px]">
                  {request.adminNote}
                </p>
              ) : null}
              <p className="mt-3 text-[11px] text-ink-faint">
                If that is unexpected, reply to the address that contacted you
                and we will look again.
              </p>
            </>
          ) : request?.status === "approved" ? (
            <>
              <PageHeader
                size="sm"
                title="You are approved"
                description={`${request.businessName} is open. Reload the dashboard to start.`}
              />
              <Link
                href="/"
                className="control mt-4 inline-flex items-center rounded bg-accent px-3 text-[12px] font-semibold text-on-accent"
              >
                Open the dashboard
              </Link>
            </>
          ) : (
            <>
              <PageHeader
                size="sm"
                title="This account is not part of a business"
                description={`${user.email} is signed in, but no business is linked to it and no registration is waiting for review. Staff and viewers join a team by opening the invite link the owner sent: that link adds this account to the business. If you registered with a different address, sign in with that one.`}
              />
              <p className="mt-3 text-[11px] text-ink-faint">
                Opening a business of your own starts on the registration page
                after signing out. Every business is reviewed before it opens.
              </p>
            </>
          )}

          <form action={signOut} className="mt-4 border-t border-line pt-3">
            <Button type="submit">Sign out</Button>
          </form>
        </div>
      </div>
    </main>
  );
}
