import type { Metadata } from "next";
import { signOut } from "@/app/(app)/actions";
import { InviteNotice, InviteShell } from "@/components/invite-shell";
import {
  inviteFailureReasonSchema,
  type InviteFailureReason,
} from "@/lib/invite-input";
import { getSessionUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Invitation — inventoryo",
  robots: { index: false, follow: false },
};

/**
 * Where a claim that failed after the address was confirmed lands.
 *
 * It is its own route, not a state of `/invite/<token>`: the claim runs after the
 * confirmation link, when the raw token is gone and only its hash was kept, so there
 * is no token to render and no link state left to read. What is known is the reason
 * the database gave, and each reason has a different fix — a second employment, a
 * registration still under review, a link that is spent, or an address that was not
 * the one the link names. Telling them all "this link is not valid" sent a person
 * refused over their own account after a new link that would fail the same way.
 *
 * `?reason=` is parsed against the closed set and never printed: an absent or unknown
 * value is the generic invalid link, which is also what a refused token with no
 * explanation deserves.
 */
const FAILURES: Record<InviteFailureReason, { title: string; body: string }> = {
  // 28000: the account that confirmed is not the address the link names (0020). The
  // link is not burned by that refusal, so signing in as the right account works.
  email: {
    title: "That was a different address",
    body: "The invitation is for another email address. Sign in with that one — the link is still unused — or ask the owner for a link to this address.",
  },
  // 23505 on a second employment. Nothing needs minting: leaving the business the
  // account is in is the whole fix, and the link survives it. That membership is not
  // always staff — 0019 refuses an owner of one business joining another as staff —
  // so the copy names both: "ask the owner" is a question with no other answer when
  // the reader is that owner, and `remove_member` keeps at least one owner per
  // business, so the fix for a sole owner is passing the business on, not a button.
  member: {
    title: "This account is already in a business",
    body: "One account works in one business. If someone else owns that business, ask them to remove this account in Settings → Team. If you own it, ownership has to pass to someone else first. The link stays usable until it is claimed.",
  },
  // 23505 on a `signup_requests` row under review, which 0033 refuses to approve
  // alongside a membership. Waiting for the decision is the fix, not a new link.
  pending: {
    title: "Your registration is still under review",
    body: "One account can own a business or work in one, not both. Once that request is decided, open this link again — it stays usable until it is claimed.",
  },
  // 22023 for both an expiry and a second use: neither has a fix on the link.
  expired: {
    title: "This link has expired or was already used",
    body: "Invites last seven days and work once. Ask the owner for a new one.",
  },
  invalid: {
    title: "This link is not valid",
    body: "It may have been mistyped or withdrawn by the owner. Ask them for a new one.",
  },
};

export default async function InviteFailedPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { reason } = await searchParams;
  const parsed = inviteFailureReasonSchema.safeParse(reason);
  const resolved = parsed.success ? parsed.data : "invalid";
  const failure = FAILURES[resolved];

  // The refusal happens after confirmation, so most visitors here hold a session. A
  // signed-out one is there because the join form found the link spent; sign-in is
  // the right way out for them.
  const user = await getSessionUser();

  // Every case but the address one leaves the account where it should be, so the way
  // out is the app. The address case is the exception: the account that confirmed is
  // the wrong one, and swapping it is the whole fix. A plain link to `/sign-in` is not
  // enough — a signed-in browser is redirected away from it, which is exactly what the
  // walkthrough showed — so that case signs out first and lands on the form.
  const action = user
    ? resolved === "email"
      ? { submit: signOut, label: "Sign out and sign in with that address" }
      : { href: "/", label: "Go to your account" }
    : undefined;

  return (
    <InviteShell>
      <InviteNotice title={failure.title} body={failure.body} action={action} />
    </InviteShell>
  );
}
