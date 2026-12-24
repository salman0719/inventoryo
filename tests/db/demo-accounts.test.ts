import { createHash, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Pool, type PoolClient } from "pg";
import { appDatabaseUrl, databaseUrl, loadEnv } from "../../db/env";

/**
 * Demo accounts and their one-day token links (decision 0027), against real
 * Postgres: an admin creates the account with the seeded baseline, only a
 * platform admin may create, rotate, list or delete it, the link hash opens a
 * session only while it is live and is replaced when a new link is made, and
 * deletion removes the business data, the business and the auth account.
 */

loadEnv();
const pool = new Pool({ connectionString: databaseUrl(), max: 4 });
const appPool = new Pool({ connectionString: appDatabaseUrl(), max: 2 });
const suffix = randomUUID().slice(0, 8);

const ids = {
  admin: randomUUID(),
  stranger: randomUUID(),
  realUser: randomUUID(),
};

const createdDemoUsers: string[] = [];
const createdBusinesses: string[] = [];

const PAYLOAD = {
  categories: ["Produce", "Dairy"],
  suppliers: [
    {
      name: "Test Produce",
      contact_name: "Alex Test",
      email: "produce@example.invalid",
      phone: "02 5550 0001",
      address: "1 Test Street",
      notes: "",
    },
    {
      name: "Test Dairy",
      contact_name: "Blake Test",
      email: "dairy@example.invalid",
      phone: "02 5550 0002",
      address: "2 Test Street",
      notes: "",
    },
  ],
  products: [
    {
      name: "Apples",
      sku: "TST-001",
      category: "Produce",
      supplier: "Test Produce",
      unit: "kg",
      cost: "2.00",
      selling: null,
      reorder: "5",
      opening: "10",
    },
    {
      name: "Milk",
      sku: "TST-002",
      category: "Dairy",
      supplier: "Test Dairy",
      unit: "ea",
      cost: "1.50",
      selling: "2.50",
      reorder: "4",
      opening: "0",
    },
  ],
  orders: [
    {
      orderNumber: "PO-9001",
      supplier: "Test Produce",
      status: "ordered",
      orderedDaysAgo: 1,
      expectedInDays: 2,
      notes: "Demo fixture order",
      lines: [
        { sku: "TST-001", quantity: 6 },
        { sku: "TST-002", quantity: 2 },
      ],
    },
  ],
};

function hash(label: string): string {
  return createHash("sha256").update(`${label}-${suffix}`).digest("hex");
}

async function asUser<T>(
  userId: string | null,
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("set local role authenticated");
    await client.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify(userId ? { sub: userId } : {}),
    ]);
    return await fn(client);
  } finally {
    await client.query("rollback").catch(() => undefined);
    client.release();
  }
}

/** Run an admin write and commit it, so later connections can see the result. */
async function asAdminCommitted<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("set local role authenticated");
    await client.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify({ sub: ids.admin }),
    ]);
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

async function asVisitor<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await appPool.connect();
  try {
    await client.query("begin");
    return await fn(client);
  } finally {
    await client.query("rollback").catch(() => undefined);
    client.release();
  }
}

type CreatedDemo = {
  userId: string;
  businessId: string;
  businessName: string;
  email: string;
  dataset: string;
  expiresAt: string | null;
};

async function createDemo(
  label: string,
  options: { dataset?: string; expiry?: string | null } = {},
): Promise<{ account: CreatedDemo; tokenHash: string }> {
  const tokenHash = hash(label);
  const account = await asAdminCommitted(async (client) => {
    const result = await client.query<{ account: CreatedDemo }>(
      `select private.create_demo_account(
         $1, $2, $3::jsonb, $4, now() + $5::interval
       ) as account`,
      [
        `Demo ${label} Cafe`,
        options.dataset ?? "cafe",
        JSON.stringify(PAYLOAD),
        tokenHash,
        options.expiry === undefined ? "1 day" : options.expiry,
      ],
    );
    return result.rows[0]?.account;
  });
  if (!account) throw new Error("create_demo_account returned no row");
  createdDemoUsers.push(account.userId);
  createdBusinesses.push(account.businessId);
  return { account, tokenHash };
}

async function demoSession(tokenHash: string): Promise<{
  status: string;
  userId?: string;
  email?: string;
  expiresAt?: string | null;
}> {
  return asVisitor(async (client) => {
    const result = await client.query<{
      session: {
        status: string;
        userId?: string;
        email?: string;
        expiresAt?: string | null;
      };
    }>("select private.demo_access_session($1) as session", [tokenHash]);
    return result.rows[0]?.session ?? { status: "invalid" };
  });
}

beforeAll(async () => {
  await pool.query(
    "insert into auth.users (id, email) values ($1, $2), ($3, $4), ($5, $6)",
    [
      ids.admin,
      `demo-admin-${suffix}@example.invalid`,
      ids.stranger,
      `demo-stranger-${suffix}@example.invalid`,
      ids.realUser,
      `demo-real-${suffix}@example.invalid`,
    ],
  );
  await pool.query("insert into platform_admins (user_id) values ($1)", [
    ids.admin,
  ]);
});

afterAll(async () => {
  if (createdBusinesses.length > 0) {
    await pool.query("delete from businesses where id = any($1::uuid[])", [
      createdBusinesses,
    ]);
  }
  if (createdDemoUsers.length > 0) {
    await pool.query("delete from auth.users where id = any($1::uuid[])", [
      createdDemoUsers,
    ]);
  }
  await pool.query("delete from auth.users where id = any($1::uuid[])", [
    [ids.admin, ids.stranger, ids.realUser],
  ]);
  await pool.end();
  await appPool.end();
});

describe("creating a demo account", () => {
  it("creates the auth user, business, owner membership, link and seeded baseline", async () => {
    const { account, tokenHash } = await createDemo("created");
    expect(account.businessName).toBe("Demo created Cafe");
    expect(account.dataset).toBe("cafe");
    expect(account.email).toMatch(
      /^demo-[0-9a-f]{12}@demo\.inventoryo\.invalid$/,
    );

    const user = await pool.query<{
      email: string | null;
      email_confirmed_at: Date | null;
      encrypted_password: string | null;
    }>(
      "select email, email_confirmed_at, encrypted_password from auth.users where id = $1",
      [account.userId],
    );
    expect(user.rows[0]?.email).toBe(account.email);
    expect(user.rows[0]?.email_confirmed_at).not.toBeNull();
    // No password: sign-in is not a way into a demo account.
    expect(user.rows[0]?.encrypted_password ?? "").toBe("");

    const member = await pool.query<{ role: string }>(
      "select role from business_members where business_id = $1 and user_id = $2",
      [account.businessId, account.userId],
    );
    expect(member.rows[0]?.role).toBe("owner");

    const counts = await pool.query<{
      products: number;
      suppliers: number;
      categories: number;
      links: number;
      movements: number;
      orders: number;
      lines: number;
    }>(
      `select
         (select count(*)::int from products where business_id = $1) as products,
         (select count(*)::int from suppliers where business_id = $1) as suppliers,
         (select count(*)::int from categories where business_id = $1) as categories,
         (select count(*)::int from product_suppliers where business_id = $1) as links,
         (select count(*)::int from stock_movements where business_id = $1) as movements,
         (select count(*)::int from purchase_orders where business_id = $1) as orders,
         (select count(*)::int from purchase_order_lines where business_id = $1) as lines`,
      [account.businessId],
    );
    expect(counts.rows[0]).toEqual({
      products: 2,
      suppliers: 2,
      categories: 2,
      links: 2,
      movements: 1,
      orders: 1,
      lines: 2,
    });

    // Opening stock is attributed to the demo account, not to the admin.
    const movement = await pool.query<{ created_by: string }>(
      "select created_by from stock_movements where business_id = $1",
      [account.businessId],
    );
    expect(movement.rows[0]?.created_by).toBe(account.userId);

    const session = await demoSession(tokenHash);
    expect(session).toMatchObject({
      status: "active",
      userId: account.userId,
      email: account.email,
    });

    const demoRow = await pool.query<{
      token_hash: string;
      dataset: string;
    }>("select token_hash, dataset from demo_accounts where user_id = $1", [
      account.userId,
    ]);
    expect(demoRow.rows[0]).toEqual({ token_hash: tokenHash, dataset: "cafe" });
  });

  it("refuses a name, dataset, hash or expiry outside the rules", async () => {
    const hashOk = hash("bad-input");
    const attempts: [string, unknown[], string][] = [
      ["x", ["cafe", JSON.stringify(PAYLOAD), hashOk, "1 day"], "22023"],
      [
        "a".repeat(81),
        ["cafe", JSON.stringify(PAYLOAD), hashOk, "1 day"],
        "22023",
      ],
      ["Demo", ["other", JSON.stringify(PAYLOAD), hashOk, "1 day"], "22023"],
      [
        "Demo",
        ["cafe", JSON.stringify(PAYLOAD), "not-a-hash", "1 day"],
        "22023",
      ],
      ["Demo", ["cafe", JSON.stringify(PAYLOAD), hashOk, "31 days"], "22023"],
      ["Demo", ["cafe", JSON.stringify(PAYLOAD), hashOk, "-1 hour"], "22023"],
    ];

    for (const [name, rest, code] of attempts) {
      await expect(
        asUser(ids.admin, (client) =>
          client.query(
            `select private.create_demo_account($1, $2, $3::jsonb, $4, now() + $5::interval)`,
            [name, ...rest],
          ),
        ),
      ).rejects.toMatchObject({ code });
    }
  });

  it("accepts a chosen expiry within 30 days and stores it", async () => {
    const { account } = await createDemo("manual-expiry", {
      expiry: "3 days",
    });
    const row = await pool.query<{ token_expires_at: Date }>(
      "select token_expires_at from demo_accounts where user_id = $1",
      [account.userId],
    );
    expect(account.expiresAt).not.toBeNull();
    const expiresAt = new Date(account.expiresAt ?? "");
    const created = row.rows[0]?.token_expires_at;
    expect(created).toBeInstanceOf(Date);
    expect(Math.abs(created!.getTime() - expiresAt.getTime())).toBeLessThan(
      1000,
    );
    const days = (expiresAt.getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(2.9);
    expect(days).toBeLessThan(3.1);
  });

  it("refuses a signed-in account that is not an admin, and no session", async () => {
    for (const userId of [ids.stranger, null]) {
      await expect(
        asUser(userId, (client) =>
          client.query(
            `select private.create_demo_account('Demo Sneak', 'cafe', $1::jsonb, $2, now() + interval '1 day')`,
            [JSON.stringify(PAYLOAD), hash("sneak")],
          ),
        ),
      ).rejects.toMatchObject({ code: "42501" });
    }
  });

  it("creates a link that never expires and keeps it live", async () => {
    const { account, tokenHash } = await createDemo("never-expires", {
      expiry: null,
    });
    expect(account.expiresAt).toBeNull();

    const row = await pool.query<{ token_expires_at: Date | null }>(
      "select token_expires_at from demo_accounts where user_id = $1",
      [account.userId],
    );
    expect(row.rows[0]?.token_expires_at).toBeNull();

    const session = await demoSession(tokenHash);
    expect(session).toMatchObject({
      status: "active",
      userId: account.userId,
      email: account.email,
      expiresAt: null,
    });

    const listed = await asUser(ids.admin, async (client) => {
      const result = await client.query<Record<string, unknown>>(
        "select * from private.list_demo_accounts()",
      );
      return result.rows.find((entry) => entry.user_id === account.userId);
    });
    expect(listed).toMatchObject({
      link_active: true,
      link_expires_at: null,
    });

    const newHash = hash("never-expires-replaced");
    await asAdminCommitted((client) =>
      client.query("select private.create_demo_token($1, $2, null)", [
        account.userId,
        newHash,
      ]),
    );
    expect((await demoSession(tokenHash)).status).toBe("invalid");
    const replaced = await demoSession(newHash);
    expect(replaced).toMatchObject({ status: "active", expiresAt: null });
  });
});

describe("listing demo accounts", () => {
  it("shows link state and counts to an admin, and never a token or hash", async () => {
    const { account } = await createDemo("listed");
    const rows = await asUser(ids.admin, async (client) => {
      const result = await client.query<Record<string, unknown>>(
        "select * from private.list_demo_accounts()",
      );
      return result.rows;
    });

    const row = rows.find((entry) => entry.user_id === account.userId);
    expect(row).toMatchObject({
      business_id: account.businessId,
      business_name: "Demo listed Cafe",
      dataset: "cafe",
      email: account.email,
      link_active: true,
      products: 2,
    });
    expect(Object.keys(row ?? {})).not.toContain("token");
    expect(Object.keys(row ?? {})).not.toContain("token_hash");
  });

  it("refuses a non-admin and a caller with no session", async () => {
    for (const userId of [ids.stranger, null]) {
      await expect(
        asUser(userId, (client) =>
          client.query("select * from private.list_demo_accounts()"),
        ),
      ).rejects.toMatchObject({ code: "42501" });
    }
  });
});

describe("the demo link and session check", () => {
  it("replaces the old link when a new one is made", async () => {
    const { account, tokenHash: oldHash } = await createDemo("rotated");
    const newHash = hash("rotated-new");

    await asAdminCommitted((client) =>
      client.query(
        `select private.create_demo_token($1, $2, now() + interval '1 day')`,
        [account.userId, newHash],
      ),
    );

    expect((await demoSession(oldHash)).status).toBe("invalid");
    expect((await demoSession(newHash)).status).toBe("active");

    await expect(
      asUser(ids.admin, (client) =>
        client.query(
          `select private.create_demo_token($1, $2, now() + interval '31 days')`,
          [account.userId, hash("too-long")],
        ),
      ),
    ).rejects.toMatchObject({ code: "22023" });

    await expect(
      asUser(ids.admin, (client) =>
        client.query(
          `select private.create_demo_token($1, $2, now() + interval '1 day')`,
          [randomUUID(), hash("missing-account")],
        ),
      ),
    ).rejects.toMatchObject({ code: "P0002" });

    await expect(
      asUser(ids.stranger, (client) =>
        client.query(
          `select private.create_demo_token($1, $2, now() + interval '1 day')`,
          [account.userId, hash("stranger-rotate")],
        ),
      ),
    ).rejects.toMatchObject({ code: "42501" });
  });

  it("reports an expired link as expired and an unknown hash as invalid", async () => {
    const { account, tokenHash } = await createDemo("expiring");
    await pool.query(
      `update demo_accounts
          set token_created_at = now() - interval '2 days',
              token_expires_at = now() - interval '1 day'
        where user_id = $1`,
      [account.userId],
    );

    expect((await demoSession(tokenHash)).status).toBe("expired");
    expect((await demoSession(hash("never-issued"))).status).toBe("invalid");
    expect((await demoSession("not-a-hash")).status).toBe("invalid");
  });

  it("keeps the session check away from signed-in application roles", async () => {
    await expect(
      asUser(ids.admin, (client) =>
        client.query("select private.demo_access_session($1)", [
          hash("role-probe"),
        ]),
      ),
    ).rejects.toMatchObject({ code: "42501" });
  });

  it("keeps the seeding helper away from the application role", async () => {
    const { account } = await createDemo("seed-helper");
    await expect(
      asUser(ids.admin, (client) =>
        client.query("select private.seed_demo_payload($1, $2::jsonb, $3)", [
          account.businessId,
          JSON.stringify(PAYLOAD),
          account.userId,
        ]),
      ),
    ).rejects.toMatchObject({ code: "42501" });
  });
});

describe("deleting a demo account", () => {
  it("removes the data, the business, the demo row and the auth user", async () => {
    const { account, tokenHash } = await createDemo("deleted");

    const deleted = await asAdminCommitted(async (client) => {
      const result = await client.query<{ deleted: unknown }>(
        "select private.delete_demo_account($1) as deleted",
        [account.userId],
      );
      return result.rows[0]?.deleted;
    });
    expect(deleted).toMatchObject({
      userId: account.userId,
      businessId: account.businessId,
    });

    const gone = await pool.query<{
      users: number;
      demo: number;
      businesses: number;
      products: number;
      movements: number;
      orders: number;
      members: number;
    }>(
      `select
         (select count(*)::int from auth.users where id = $1) as users,
         (select count(*)::int from demo_accounts where user_id = $1) as demo,
         (select count(*)::int from businesses where id = $2) as businesses,
         (select count(*)::int from products where business_id = $2) as products,
         (select count(*)::int from stock_movements where business_id = $2) as movements,
         (select count(*)::int from purchase_orders where business_id = $2) as orders,
         (select count(*)::int from business_members where business_id = $2) as members`,
      [account.userId, account.businessId],
    );
    expect(gone.rows[0]).toEqual({
      users: 0,
      demo: 0,
      businesses: 0,
      products: 0,
      movements: 0,
      orders: 0,
      members: 0,
    });

    expect((await demoSession(tokenHash)).status).toBe("invalid");

    await expect(
      asUser(ids.admin, (client) =>
        client.query("select private.delete_demo_account($1)", [
          account.userId,
        ]),
      ),
    ).rejects.toMatchObject({ code: "P0002" });
  });

  it("refuses a real account, a non-admin and no session", async () => {
    const { account } = await createDemo("guarded");

    await expect(
      asUser(ids.admin, (client) =>
        client.query("select private.delete_demo_account($1)", [ids.realUser]),
      ),
    ).rejects.toMatchObject({ code: "P0002" });

    for (const userId of [ids.stranger, null]) {
      await expect(
        asUser(userId, (client) =>
          client.query("select private.delete_demo_account($1)", [
            account.userId,
          ]),
        ),
      ).rejects.toMatchObject({ code: "42501" });
    }
  });
});
