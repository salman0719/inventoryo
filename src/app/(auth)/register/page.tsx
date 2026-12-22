import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandLogo } from "@/components/brand";
import { PageHeader } from "@/components/page-header";
import { joinPath } from "@/lib/invite-input";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Create an account — inventoryo" };

/**
 * Business registration, and nothing else.
 *
 * Joining a team used to be a mode of this page. It is not: an invited person creates
 * the account on `/join/<token>`, which asks for no business name and files no
 * registration. An old `?invite=…` link — including one whose token is invalid — is
 * sent to that page rather than shown this form, so a joiner can never end up filing a
 * business registration by following their own link.
 */
export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string }>;
}) {
  const { invite } = await searchParams;
  if (invite !== undefined) redirect(joinPath(invite));

  return (
    <main className="flex min-h-dvh items-center justify-center bg-panel px-4 py-10">
      <div className="w-full max-w-[420px]">
        <div className="mb-3">
          <BrandLogo tile={24} className="text-[17px]" />
        </div>
        <div className="rounded border border-line bg-surface p-5">
          <div className="flex flex-col gap-4">
            <PageHeader
              size="sm"
              title="Create an account"
              description="One account per business owner. We review every registration before the business opens."
            />
            <RegisterForm />
          </div>
        </div>
        <p className="mt-3 text-[11px] text-ink-faint">
          Already have an account?{" "}
          <Link href="/sign-in" className="underline hover:text-accent">
            Sign in
          </Link>
          . Joining a team? Use the invite link the owner sent you.
        </p>
      </div>
    </main>
  );
}
