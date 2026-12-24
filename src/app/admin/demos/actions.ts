"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isPlatformAdmin } from "@/lib/admin";
import { resolveAppOrigin } from "@/lib/app-origin";
import {
  demoAccountRefSchema,
  demoCreateSchema,
  demoPath,
  parseDemoExpiryInput,
  type DemoErrorCode,
} from "@/lib/demo-input";
import {
  createDemoAccount,
  createDemoToken,
  deleteDemoAccount,
} from "@/lib/demos";
import { getSessionUser } from "@/lib/session";

/**
 * The admin panel's demo account writes.
 *
 * Like the registration actions, every action re-checks the platform admin list
 * on the server before it calls SQL, and the database checks it again. The raw
 * link is returned to the form state only: it never goes into a redirect URL, so
 * it cannot leak into browser history or access logs.
 */

export type DemoCreateState = {
  error?: string;
  url?: string;
  businessName?: string;
  /** Null when the link never expires. */
  expiresAt?: string | null;
};

export type DemoTokenState = {
  error?: string;
  url?: string;
  /** Null when the link never expires. */
  expiresAt?: string | null;
};

const DEMO_ERROR_COPY: Record<DemoErrorCode, string> = {
  "not-admin": "That action needs a platform admin account.",
  missing: "That demo account no longer exists. Reload the page.",
  invalid: "The request could not be read. Reload and try again.",
  failed: "That did not save. Try again.",
};

async function requireAdmin() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  if (!(await isPlatformAdmin(user.id))) redirect("/admin");
  return user;
}

async function linkUrl(token: string): Promise<string> {
  const store = await headers();
  const origin = resolveAppOrigin({
    forwardedHost: store.get("x-forwarded-host"),
    host: store.get("host"),
    protocol: store.get("x-forwarded-proto"),
    configured: process.env.APP_URL,
  });
  return `${origin}${demoPath(token)}`;
}

function revalidateDemoPaths(): void {
  for (const path of [
    "/admin",
    "/admin/demos",
    "/admin/accounts",
    "/admin/businesses",
    "/admin/registrations",
  ]) {
    revalidatePath(path);
  }
}

export async function createDemoAccountAction(
  _previous: DemoCreateState,
  formData: FormData,
): Promise<DemoCreateState> {
  const user = await requireAdmin();
  const parsed = demoCreateSchema.safeParse({
    businessName: formData.get("businessName"),
    dataset: formData.get("dataset"),
  });
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? DEMO_ERROR_COPY.invalid,
    };
  }

  const expiry = parseDemoExpiryInput(
    formData.get("expiresAt"),
    new Date(),
    formData.get("neverExpires"),
  );
  if (!expiry.ok) return { error: expiry.message };

  const result = await createDemoAccount(
    user.id,
    parsed.data,
    expiry.expiresAt,
  );
  if (!result.ok) return { error: DEMO_ERROR_COPY[result.reason] };

  revalidateDemoPaths();
  return {
    url: await linkUrl(result.token),
    businessName: result.account.businessName,
    expiresAt: result.expiresAt ? result.expiresAt.toISOString() : null,
  };
}

export async function createDemoTokenAction(
  _previous: DemoTokenState,
  formData: FormData,
): Promise<DemoTokenState> {
  const user = await requireAdmin();
  const parsed = demoAccountRefSchema.safeParse({
    accountId: formData.get("accountId"),
  });
  if (!parsed.success) return { error: DEMO_ERROR_COPY.invalid };

  const expiry = parseDemoExpiryInput(
    formData.get("expiresAt"),
    new Date(),
    formData.get("neverExpires"),
  );
  if (!expiry.ok) return { error: expiry.message };

  const result = await createDemoToken(
    user.id,
    parsed.data.accountId,
    expiry.expiresAt,
  );
  if (!result.ok) return { error: DEMO_ERROR_COPY[result.reason] };

  revalidateDemoPaths();
  return {
    url: await linkUrl(result.token),
    expiresAt: result.expiresAt ? result.expiresAt.toISOString() : null,
  };
}

export async function deleteDemoAccountAction(
  formData: FormData,
): Promise<void> {
  const user = await requireAdmin();
  const parsed = demoAccountRefSchema.safeParse({
    accountId: formData.get("accountId"),
  });
  if (!parsed.success) redirect("/admin/demos?error=invalid");

  const result = await deleteDemoAccount(user.id, parsed.data.accountId);
  if (!result.ok) redirect(`/admin/demos?error=${result.reason}`);

  revalidateDemoPaths();
  redirect("/admin/demos?done=deleted");
}
