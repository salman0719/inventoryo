import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";

/**
 * Demo account link rules, with no database access so they are unit-testable.
 *
 * A demo link is a bearer credential that replaces the sign-in flow for one
 * account (decision 0027). Only its SHA-256 is stored, one link is live per
 * account, and it lasts one day. The raw token exists only in the response that
 * mints it and in the cookie the link sets.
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

/** Hours a demo link stays usable. The database refuses anything over a day. */
export const DEMO_TTL_HOURS = 24;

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
