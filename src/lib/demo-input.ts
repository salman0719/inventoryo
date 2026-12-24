import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";

/**
 * Demo account link rules, with no database access so they are unit-testable.
 *
 * A demo link is a bearer credential that replaces the sign-in flow for one
 * account (decision 0027). Only its SHA-256 is stored, one link is live per
 * account, and it lasts one day by default. The admin can set a time up to 30
 * days ahead or choose that the link never expires. The raw token exists only
 * in the response that mints it and in the cookie the link sets.
 */
export const DEMO_COOKIE = "inventoryo_demo";

export const DEMO_DATASETS = ["cafe", "retail"] as const;

export type DemoDataset = (typeof DEMO_DATASETS)[number];

export const DEMO_DATASET_LABELS: Record<DemoDataset, string> = {
  cafe: "Café or restaurant",
  retail: "Retail shop",
};

/** 32 random bytes in base64url: 43 characters, no padding. Same shape as an invite. */
export const DEMO_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const demoTokenSchema = z
  .string()
  .trim()
  .regex(DEMO_TOKEN_PATTERN, "That demo link is not valid.");

/** Hours a demo link stays usable by default. The database refuses anything over 30 days. */
export const DEMO_TTL_HOURS = 24;

/** Most a demo link may last when the admin sets the time by hand. */
export const DEMO_MAX_TTL_DAYS = 30;

const DEMO_DATETIME_LOCAL_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export function newDemoToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashDemoToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Path on this app; the admin copies the absolute URL built from it. */
export function demoPath(token: string): string {
  return `/demo/${token}`;
}

export function demoExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + DEMO_TTL_HOURS * 60 * 60 * 1000);
}

/** A Date as the value of a `datetime-local` input, read as UTC. */
export function formatDemoExpiryInput(date: Date): string {
  return date.toISOString().slice(0, 16);
}

export type DemoExpiryParse =
  { ok: true; expiresAt: Date | null } | { ok: false; message: string };

/** The "Never expires" checkbox posts "on" when ticked. */
const demoNeverExpiresSchema = z.union([
  z.literal("on"),
  z.literal("true"),
  z.literal(true),
]);

/**
 * Read the admin's optional expiry field. The input is a `datetime-local`
 * value read as UTC, matching the UTC times the admin screen shows. A ticked
 * "Never expires" box returns a null expiry; the database stores a live link
 * with no end time. An empty field keeps the default of one day from now; the
 * database applies the same future and 30-day limits to a chosen time.
 */
export function parseDemoExpiryInput(
  value: unknown,
  now: Date = new Date(),
  neverExpires: unknown = false,
): DemoExpiryParse {
  if (demoNeverExpiresSchema.safeParse(neverExpires).success) {
    return { ok: true, expiresAt: null };
  }
  const raw = typeof value === "string" ? value.trim() : "";
  if (raw === "") return { ok: true, expiresAt: demoExpiry(now) };
  if (!DEMO_DATETIME_LOCAL_PATTERN.test(raw)) {
    return { ok: false, message: "Enter the link expiry as a date and time." };
  }
  const expiresAt = new Date(`${raw}:00.000Z`);
  if (Number.isNaN(expiresAt.getTime())) {
    return { ok: false, message: "Enter the link expiry as a date and time." };
  }
  if (expiresAt.getTime() <= now.getTime()) {
    return { ok: false, message: "Choose an expiry time in the future." };
  }
  if (expiresAt.getTime() > now.getTime() + DEMO_MAX_TTL_DAYS * 86_400_000) {
    return {
      ok: false,
      message: `Keep the link expiry within ${DEMO_MAX_TTL_DAYS} days.`,
    };
  }
  return { ok: true, expiresAt };
}

/** What the create form posts. The name is collapsed to single spaces and bounded. */
export const demoCreateSchema = z.object({
  businessName: z
    .string()
    .trim()
    .transform((value) => value.replace(/\s+/g, " "))
    .pipe(
      z
        .string()
        .min(2, "Enter a business name of 2 characters or more.")
        .max(80, "Keep the business name to 80 characters or fewer."),
    ),
  dataset: z.enum(DEMO_DATASETS, "Choose the café or retail demo data."),
});

export type DemoCreateInput = z.infer<typeof demoCreateSchema>;

/** A demo account id from a form: the account's auth user id. */
export const demoAccountRefSchema = z.object({
  accountId: z.uuid("That demo account is no longer available."),
});

export type DemoErrorCode = "not-admin" | "missing" | "invalid" | "failed";

/** A refused demo operation, as a short code the admin screen turns into a sentence. */
export function demoErrorCode(error: unknown): DemoErrorCode {
  if (typeof error !== "object" || error === null) return "failed";
  const { code } = error as { code?: string };
  if (code === "42501") return "not-admin";
  if (code === "P0002") return "missing";
  if (code === "22023") return "invalid";
  return "failed";
}
