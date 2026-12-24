import { describe, expect, it } from "vitest";
import {
  DEMO_MAX_TTL_DAYS,
  DEMO_TTL_HOURS,
  demoAccountRefSchema,
  demoCreateSchema,
  demoErrorCode,
  demoExpiry,
  demoPath,
  demoTokenSchema,
  formatDemoExpiryInput,
  hashDemoToken,
  newDemoToken,
  parseDemoExpiryInput,
} from "@/lib/demo-input";

describe("demo tokens", () => {
  it("mints 43-character base64url tokens that pass the token schema", () => {
    const token = newDemoToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(demoTokenSchema.safeParse(token).success).toBe(true);
    expect(newDemoToken()).not.toBe(token);
  });

  it("hashes to a stored 64-character hex digest", () => {
    const token = newDemoToken();
    const digest = hashDemoToken(token);
    expect(digest).toMatch(/^[0-9a-f]{64}$/);
    expect(hashDemoToken(token)).toBe(digest);
    expect(digest).not.toContain(token);
  });

  it("refuses a malformed token", () => {
    for (const value of ["", "short", "a".repeat(42), "a".repeat(44), "a/b"]) {
      expect(demoTokenSchema.safeParse(value).success).toBe(false);
    }
    expect(demoTokenSchema.parse(` ${newDemoToken()} `)).toMatch(
      /^[A-Za-z0-9_-]{43}$/,
    );
  });

  it("builds the path and a one-day expiry", () => {
    const token = "a".repeat(43);
    const now = new Date("2026-12-24T00:00:00.000Z");
    const expiry = demoExpiry(now);
    expect(demoPath(token)).toBe(`/demo/${token}`);
    expect(DEMO_TTL_HOURS).toBe(24);
    expect(expiry.toISOString()).toBe("2026-12-25T00:00:00.000Z");
  });
});

describe("the manual link expiry", () => {
  const now = new Date("2026-12-24T00:00:00.000Z");

  it("formats and reads a UTC datetime-local value", () => {
    expect(formatDemoExpiryInput(new Date("2026-12-26T14:30:00.000Z"))).toBe(
      "2026-12-26T14:30",
    );
    const parsed = parseDemoExpiryInput("2026-12-26T14:30", now);
    expect(parsed).toEqual({
      ok: true,
      expiresAt: new Date("2026-12-26T14:30:00.000Z"),
    });
  });

  it("falls back to one day from now when the field is empty", () => {
    for (const value of [null, undefined, "", "   "]) {
      expect(parseDemoExpiryInput(value, now)).toEqual({
        ok: true,
        expiresAt: new Date("2026-12-25T00:00:00.000Z"),
      });
    }
  });

  it("returns no expiry when Never expires is ticked, and ignores the date field", () => {
    for (const flag of ["on", "true", true]) {
      expect(parseDemoExpiryInput("2026-12-26T14:30", now, flag)).toEqual({
        ok: true,
        expiresAt: null,
      });
      expect(parseDemoExpiryInput("not a date", now, flag)).toEqual({
        ok: true,
        expiresAt: null,
      });
    }
    for (const flag of [null, undefined, "", "off", false]) {
      expect(parseDemoExpiryInput("2026-12-26T14:30", now, flag)).toEqual({
        ok: true,
        expiresAt: new Date("2026-12-26T14:30:00.000Z"),
      });
    }
  });

  it("refuses a past time, a malformed value and more than 30 days", () => {
    expect(parseDemoExpiryInput("2026-12-23T23:59", now)).toMatchObject({
      ok: false,
    });
    expect(parseDemoExpiryInput("2026-12-24T00:00", now)).toMatchObject({
      ok: false,
    });
    expect(parseDemoExpiryInput("tomorrow", now)).toMatchObject({
      ok: false,
    });
    expect(DEMO_MAX_TTL_DAYS).toBe(30);
    expect(parseDemoExpiryInput("2027-01-23T00:01", now)).toMatchObject({
      ok: false,
    });
    expect(parseDemoExpiryInput("2027-01-23T00:00", now)).toMatchObject({
      ok: true,
    });
  });
});

describe("the admin forms", () => {
  it("trims and collapses a business name and keeps a known dataset", () => {
    const parsed = demoCreateSchema.safeParse({
      businessName: "  Demo   Corner  Cafe ",
      dataset: "cafe",
    });
    expect(parsed.success).toBe(true);
    expect(parsed.data).toEqual({
      businessName: "Demo Corner Cafe",
      dataset: "cafe",
    });
  });

  it("refuses a short name, an over-long name and an unknown dataset", () => {
    expect(
      demoCreateSchema.safeParse({ businessName: "A", dataset: "cafe" })
        .success,
    ).toBe(false);
    expect(
      demoCreateSchema.safeParse({
        businessName: "A".repeat(81),
        dataset: "retail",
      }).success,
    ).toBe(false);
    expect(
      demoCreateSchema.safeParse({ businessName: "Demo", dataset: "other" })
        .success,
    ).toBe(false);
  });

  it("requires a uuid account id", () => {
    const id = "2cad023d-b710-4920-889f-c0d812ca0597";
    expect(demoAccountRefSchema.safeParse({ accountId: id }).success).toBe(
      true,
    );
    expect(demoAccountRefSchema.safeParse({ accountId: "all" }).success).toBe(
      false,
    );
    expect(demoAccountRefSchema.safeParse({}).success).toBe(false);
  });
});

describe("demoErrorCode", () => {
  it("keeps the refusals a reviewer can meet and hides the rest", () => {
    expect(demoErrorCode({ code: "42501" })).toBe("not-admin");
    expect(demoErrorCode({ code: "P0002" })).toBe("missing");
    expect(demoErrorCode({ code: "22023" })).toBe("invalid");
    expect(demoErrorCode({ code: "XX000" })).toBe("failed");
    expect(demoErrorCode(new Error("connection reset"))).toBe("failed");
    expect(demoErrorCode(null)).toBe("failed");
  });
});
