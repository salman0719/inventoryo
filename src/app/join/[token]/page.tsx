import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { InviteNotice, InviteShell } from "@/components/invite-shell";
import {
  invitePath,
  inviteTokenSchema,
  maskInviteEmail,
} from "@/lib/invite-input";
import { previewInviteForVisitor } from "@/lib/invites";
import { getSessionUser } from "@/lib/session";
import { JoinForm } from "./join-form";

export const metadata: Metadata = {
  title: "Join your team — inventoryo",
  robots: { index: false, follow: false },
};

/**
 * Registration for someone joining through an invite link, and the only place a person
 * can create an account to join a team.
 *
 * It is deliberately not `/register`: that page files a business registration, and a
 * joiner on it would either invent a business name or file a queue row that could never
 * be approved alongside a membership. Here there is no business field at all — the
 * link fixes the business and the role.
 *
 * A signed-in visitor is sent back to the link, which is where the claim happens; the
 * token stays in the path and the database re-checks it at the claim. An invalid, used
 * or expired link stops here with a notice, and never offers a way into the owner's
 * registration.
 */
export default async function JoinPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const parsed = inviteTokenSchema.safeParse(token);

  if (!parsed.success) {
    return (
      <InviteShell>
        <InviteNotice
          title="This invitation link is not valid"
          body="It may have been mistyped or revoked by the owner. Ask them for a new link; an account cannot be created from this one."
        />
      </InviteShell>
    );
  }

  const user = await getSessionUser();
  if (user) redirect(invitePath(parsed.data));

  const invite = await previewInviteForVisitor(parsed.data);
  if (invite.status !== "active") {
    return (
      <InviteShell>
        {invite.status === "used" ? (
          <InviteNotice
            title="This link has been used"
            body="An invite works once. Ask the owner for a fresh link if you still need access."
          />
        ) : invite.status === "expired" ? (
          <InviteNotice
            title="This link has expired"
            body="Invite links last seven days, and links made before they were tied to an address no longer work. Ask the owner to make another."
          />
        ) : (
          <InviteNotice
            title="This invitation link is not valid"
            body="It may have been mistyped or revoked by the owner. Ask them for a new link."
          />
        )}
      </InviteShell>
    );
  }

  return (
    <InviteShell>
      <PageHeader
        size="sm"
        title="Join your team"
        description="This account joins the business that invited you. No business name is needed: the link decides which business, and the owner can see who joins."
      />
      {/* Masked here, not in the form: a client component's props are serialised into
          the payload the browser receives, so the raw address would be readable by
          anyone the link was forwarded to. */}
      <JoinForm
        inviteToken={parsed.data}
        maskedEmail={invite.email ? maskInviteEmail(invite.email) : null}
      />
    </InviteShell>
  );
}
