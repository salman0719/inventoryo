import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/components/brand";
import { PageHeader } from "@/components/page-header";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in — inventoryo" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-panel px-4 py-10">
      <div className="w-full max-w-[380px]">
        <div className="mb-3">
          <BrandLogo tile={24} className="text-[17px]" />
        </div>
        <div className="rounded border border-line bg-surface p-5">
          <div className="flex flex-col gap-4">
            <PageHeader
              size="sm"
              title="Sign in"
              description="Use your business account to open its stock and purchasing data."
            />
            <SignInForm next={next} />
          </div>
        </div>
        <p className="mt-3 text-[11px] text-ink-faint">
          New here?{" "}
          <Link href="/register" className="underline hover:text-accent">
            Create an account
          </Link>
          . Every business is reviewed before it opens.
        </p>
      </div>
    </main>
  );
}
