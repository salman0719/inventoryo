import { withVisitor } from "./db";
import { demoTokenSchema, hashDemoToken } from "./demo-input";

/**
 * Resolve a demo token into a session, with no signed-in user.
 *
 * This is the second anonymous read on the proxy path, next to the invite
 * visitor read: `private.demo_access_session` is granted to `app_user` alone
 * and returns the demo account's id and email only while its link is live.
 * The token is hashed here, so the raw value never reaches the database.
 */
export type DemoSession =
  | {
      status: "active";
      userId: string;
      email: string | null;
      /** Null when the link never expires. */
      expiresAt: string | null;
    }
  | { status: "expired"; expiresAt: string | null }
  | { status: "invalid" };

type SessionRow = {
  status?: string;
  userId?: string;
  email?: string | null;
  expiresAt?: string | null;
};

export async function getDemoSession(token: string): Promise<DemoSession> {
  const parsed = demoTokenSchema.safeParse(token);
  if (!parsed.success) return { status: "invalid" };

  const row = await withVisitor(async (client) => {
    const result = await client.query<{ session: SessionRow }>(
      "select private.demo_access_session($1) as session",
      [hashDemoToken(parsed.data)],
    );
    return result.rows[0]?.session;
  });

  if (row?.status === "active" && typeof row.userId === "string") {
    return {
      status: "active",
      userId: row.userId,
      email: row.email ?? null,
      expiresAt: typeof row.expiresAt === "string" ? row.expiresAt : null,
    };
  }
  if (row?.status === "expired") {
    return {
      status: "expired",
      expiresAt: typeof row.expiresAt === "string" ? row.expiresAt : null,
    };
  }
  return { status: "invalid" };
}
