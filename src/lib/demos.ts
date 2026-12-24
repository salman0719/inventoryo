import { buildResetPayload } from "../../db/seed-demo";
import { withTenant } from "./db";
import {
  demoErrorCode,
  demoExpiry,
  hashDemoToken,
  newDemoToken,
  type DemoCreateInput,
  type DemoDataset,
  type DemoErrorCode,
} from "./demo-input";

/**
 * Demo account writes and reads (decision 0027).
 *
 * Every call runs as the signed-in platform admin through `withTenant`; the SQL
 * functions check the admin list themselves. The raw link token is minted here
 * and returned once, then only its SHA-256 reaches the database. Creating an
 * account seeds the business from the same payload `reset_demo_business` uses, so
 * a demo account cannot drift from a freshly seeded business.
 */

export type DemoAccount = {
  userId: string;
  email: string;
  businessId: string;
  businessName: string;
  dataset: DemoDataset;
  createdAt: string;
  linkCreatedAt: string | null;
  linkExpiresAt: string | null;
  linkActive: boolean;
  products: number;
};

type DemoAccountRow = {
  user_id: string;
  email: string;
  business_id: string;
  business_name: string;
  dataset: string;
  created_at: Date;
  link_created_at: Date | null;
  link_expires_at: Date | null;
  link_active: boolean;
  products: number;
};

export async function listDemoAccounts(userId: string): Promise<DemoAccount[]> {
  return withTenant(userId, async (client) => {
    const result = await client.query<DemoAccountRow>(
      "select * from private.list_demo_accounts()",
    );
    return result.rows.map((row) => ({
      userId: row.user_id,
      email: row.email,
      businessId: row.business_id,
      businessName: row.business_name,
      dataset: row.dataset as DemoDataset,
      createdAt: row.created_at.toISOString(),
      linkCreatedAt: row.link_created_at
        ? row.link_created_at.toISOString()
        : null,
      linkExpiresAt: row.link_expires_at
        ? row.link_expires_at.toISOString()
        : null,
      linkActive: row.link_active,
      products: row.products,
    }));
  });
}

export type DemoCreateResult =
  | {
      ok: true;
      account: {
        userId: string;
        businessId: string;
        businessName: string;
        email: string;
        dataset: DemoDataset;
        expiresAt: string | null;
      };
      token: string;
      expiresAt: Date | null;
    }
  | { ok: false; reason: DemoErrorCode };

type CreatedRow = {
  userId: string;
  businessId: string;
  businessName: string;
  email: string;
  dataset: string;
  expiresAt: string | null;
};

export async function createDemoAccount(
  userId: string,
  input: DemoCreateInput,
  expiresAt: Date | null = demoExpiry(),
): Promise<DemoCreateResult> {
  const token = newDemoToken();
  const payload = buildResetPayload(input.dataset);

  try {
    const created = await withTenant(userId, async (client) => {
      const result = await client.query<{ account: CreatedRow }>(
        `select private.create_demo_account($1, $2, $3::jsonb, $4, $5) as account`,
        [
          input.businessName,
          input.dataset,
          JSON.stringify(payload),
          hashDemoToken(token),
          expiresAt,
        ],
      );
      return result.rows[0]?.account;
    });
    if (!created) return { ok: false, reason: "failed" };

    return {
      ok: true,
      token,
      expiresAt,
      account: {
        ...created,
        dataset: created.dataset as DemoDataset,
      },
    };
  } catch (error) {
    return { ok: false, reason: demoErrorCode(error) };
  }
}

export type DemoTokenResult =
  | { ok: true; token: string; expiresAt: Date | null }
  | { ok: false; reason: DemoErrorCode };

export async function createDemoToken(
  userId: string,
  demoUserId: string,
  expiresAt: Date | null = demoExpiry(),
): Promise<DemoTokenResult> {
  const token = newDemoToken();

  try {
    await withTenant(userId, (client) =>
      client.query("select private.create_demo_token($1, $2, $3)", [
        demoUserId,
        hashDemoToken(token),
        expiresAt,
      ]),
    );
    return { ok: true, token, expiresAt };
  } catch (error) {
    return { ok: false, reason: demoErrorCode(error) };
  }
}

export type DemoDeleteResult =
  { ok: true } | { ok: false; reason: DemoErrorCode };

export async function deleteDemoAccount(
  userId: string,
  demoUserId: string,
): Promise<DemoDeleteResult> {
  try {
    await withTenant(userId, (client) =>
      client.query("select private.delete_demo_account($1)", [demoUserId]),
    );
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: demoErrorCode(error) };
  }
}
