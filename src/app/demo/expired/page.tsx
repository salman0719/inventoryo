import type { Metadata } from "next";
import { BrandLogo } from "@/components/brand";

export const metadata: Metadata = {
  title: "Demo link expired — inventoryo",
  robots: { index: false, follow: false },
};

/**
 * The one screen a dead demo link reaches: expired, replaced by a newer link,
 * or never issued. The account may still exist; only the link ended.
 */
export default function DemoExpiredPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-panel px-4 py-10">
      <div className="w-full max-w-[420px]">
        <div className="mb-3">
          <BrandLogo tile={24} className="text-[17px]" />
        </div>
        <div className="rounded border border-line bg-surface p-5">
          <h1 className="text-[15px] font-semibold">
            This demo link is no longer valid
          </h1>
          <p className="mt-2 text-[12px] text-ink-muted">
            Demo links end after the time chosen when they were made. Ask the
            person who sent it to make a new link. If they deleted the demo
            account, there is nothing left to open.
          </p>
        </div>
      </div>
    </main>
  );
}
