"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import type { BrandRole, TeamMemberSummary } from "@/lib/adminTypes";
import type { PlanEntitlements } from "@/lib/marketing/plans";

type Invitation = {
  id: string;
  email: string;
  role: BrandRole;
  status: string;
  expiresAt: string;
  createdAt: string;
};

type SeatUsage = {
  activeMembers: number;
  pendingInvites: number;
  usedSeats: number;
};

type Props = {
  initialMembers: TeamMemberSummary[];
  initialInvitations: Invitation[];
  currentMember: { id: string; role: BrandRole };
  entitlements: PlanEntitlements | null;
  usage: SeatUsage;
};

const roleOptions: BrandRole[] = ["OWNER", "MEMBER", "VIEWER"];

function roleLabel(role: BrandRole) {
  return role.charAt(0) + role.slice(1).toLowerCase();
}

export function TeamSettingsClient({
  initialMembers,
  initialInvitations,
  currentMember,
  entitlements,
  usage,
}: Props) {
  const [members, setMembers] = useState(initialMembers);
  const [invitations, setInvitations] = useState(initialInvitations);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<BrandRole>("MEMBER");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const isTeam = Boolean(entitlements?.teamCollaboration);
  const isOwner = currentMember.role === "OWNER";
  const seatLimit = entitlements?.seats ?? 1;

  async function refreshTeam() {
    const res = await fetch("/api/admin/team/members");
    const data = await res.json();
    if (res.ok) {
      setMembers(data.members ?? []);
      setInvitations(data.invitations ?? []);
    }
  }

  async function invite() {
    setBusy("invite");
    setError(null);
    setMessage(null);
    const res = await fetch("/api/admin/team/invitations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, role }),
    });
    const data = await res.json();
    setBusy(null);
    if (!res.ok) {
      setError(data.error ?? "Invite failed.");
      return;
    }
    setEmail("");
    setRole("MEMBER");
    setInvitations((prev) => [data.invitation, ...prev]);
    setMessage(`Invite ready: ${data.inviteUrl}`);
  }

  async function updateRole(memberId: string, nextRole: BrandRole) {
    setBusy(memberId);
    setError(null);
    const res = await fetch(`/api/admin/team/members/${memberId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    const data = await res.json();
    setBusy(null);
    if (!res.ok) {
      setError(data.error ?? "Role update failed.");
      return;
    }
    setMembers((prev) =>
      prev.map((member) => (member.id === memberId ? data.member : member)),
    );
  }

  async function remove(memberId: string) {
    if (!window.confirm("Remove this teammate from the workspace?")) return;
    setBusy(memberId);
    setError(null);
    const res = await fetch(`/api/admin/team/members/${memberId}`, {
      method: "DELETE",
    });
    const data = await res.json();
    setBusy(null);
    if (!res.ok) {
      setError(data.error ?? "Remove failed.");
      return;
    }
    await refreshTeam();
  }

  async function revoke(invitationId: string) {
    setBusy(invitationId);
    setError(null);
    const res = await fetch(
      `/api/admin/team/invitations/${invitationId}/revoke`,
      { method: "POST" },
    );
    const data = await res.json();
    setBusy(null);
    if (!res.ok) {
      setError(data.error ?? "Revoke failed.");
      return;
    }
    setInvitations((prev) =>
      prev.filter((invitation) => invitation.id !== invitationId),
    );
  }

  return (
    <div className="space-y-6">
      {!isTeam ? (
        <div className="rounded-2xl border border-primary/20 bg-primary/10 p-5">
          <h2 className="text-base font-semibold text-foreground">
            Team collaboration is available on Team
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Upgrade to invite teammates, assign proposals, share notes, and run
            bulk actions.
          </p>
          <Link
            href="/admin/settings/billing"
            className="mt-4 inline-flex h-9 items-center justify-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            Upgrade to Team
          </Link>
        </div>
      ) : null}

      <div className="rounded-2xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Members
            </h2>
            <p className="text-sm text-muted-foreground">
              {usage.usedSeats} / {seatLimit} seats used
              {usage.pendingInvites > 0
                ? ` (${usage.pendingInvites} pending)`
                : ""}
            </p>
          </div>
        </div>

        <div className="mt-4 divide-y divide-border">
          {members.map((member) => (
            <div
              key={member.id}
              className="flex flex-wrap items-center gap-3 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">
                  {member.name ?? member.email}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {member.email}
                  {member.status === "REMOVED" ? " · removed" : ""}
                </p>
              </div>

              {isTeam && isOwner && member.status === "ACTIVE" ? (
                <select
                  value={member.role}
                  disabled={busy === member.id}
                  onChange={(event) =>
                    updateRole(member.id, event.target.value as BrandRole)
                  }
                  className="rounded-md border border-border bg-background px-2 py-1 text-sm"
                >
                  {roleOptions.map((option) => (
                    <option key={option} value={option}>
                      {roleLabel(option)}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                  {roleLabel(member.role)}
                </span>
              )}

              {isTeam &&
              isOwner &&
              member.status === "ACTIVE" &&
              member.id !== currentMember.id ? (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy === member.id}
                  onClick={() => remove(member.id)}
                >
                  Remove
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      </div>

      {isTeam && isOwner ? (
        <div className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="text-base font-semibold text-foreground">
            Invite teammate
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="teammate@example.com"
              className="rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
            <select
              value={role}
              onChange={(event) => setRole(event.target.value as BrandRole)}
              className="rounded-md border border-border bg-background px-3 py-2 text-sm"
            >
              {roleOptions.map((option) => (
                <option key={option} value={option}>
                  {roleLabel(option)}
                </option>
              ))}
            </select>
            <Button
              disabled={busy === "invite" || email.trim().length === 0}
              onClick={invite}
            >
              {busy === "invite" ? "Inviting…" : "Invite"}
            </Button>
          </div>

          {invitations.length > 0 ? (
            <div className="mt-5">
              <h3 className="text-sm font-semibold text-foreground">
                Pending invites
              </h3>
              <div className="mt-2 divide-y divide-border">
                {invitations.map((invitation) => (
                  <div
                    key={invitation.id}
                    className="flex flex-wrap items-center gap-3 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-foreground">
                        {invitation.email}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {roleLabel(invitation.role)} · expires{" "}
                        {new Date(invitation.expiresAt).toLocaleDateString()}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busy === invitation.id}
                      onClick={() => revoke(invitation.id)}
                    >
                      Revoke
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {message ? (
        <p className="rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-700">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-xl bg-danger/10 p-3 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
