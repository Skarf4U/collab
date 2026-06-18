"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { SourceBadge, StatusBadge, TierBadge } from "@/components/ui/StatusBadge";
import { ProposalActionMenu } from "./ProposalActionMenu";
import {
  formatCents,
  formatCompactNumber,
  formatEngagementRate,
} from "@/lib/money";
import { isPseudoHandle } from "@/lib/instagram/identity";
import type {
  AdminProposal,
  BrandRole,
  TeamMemberSummary,
} from "@/lib/adminTypes";
import type { PlanEntitlements } from "@/lib/marketing/plans";

function usageLabel(days: number): string {
  if (days === 30) return "30 days paid ads";
  if (days === 90) return "90 days paid ads";
  return "No ad usage";
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function ProposalDetailDrawer({
  proposal,
  currentMember,
  entitlements,
  teamMembers,
  onClose,
  onUpdated,
}: {
  proposal: AdminProposal | null;
  currentMember: { id: string; role: BrandRole };
  entitlements: PlanEntitlements | null;
  teamMembers: TeamMemberSummary[];
  onClose: () => void;
  onUpdated: (proposal: AdminProposal) => void;
}) {
  const [noteBody, setNoteBody] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (proposal) window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [proposal, onClose]);

  const teamEnabled = Boolean(entitlements?.teamCollaboration);
  const canEdit =
    currentMember.role === "OWNER" || currentMember.role === "MEMBER";

  async function assign(assignedToMemberId: string | null) {
    if (!proposal) return;
    setBusy("assignment");
    setError(null);
    const res = await fetch(`/api/admin/proposals/${proposal.id}/assignment`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assignedToMemberId }),
    });
    const data = await res.json();
    setBusy(null);
    if (!res.ok) {
      setError(data.error ?? "Assignment failed.");
      return;
    }
    onUpdated(data.proposal);
  }

  async function addNote() {
    if (!proposal || noteBody.trim().length === 0) return;
    setBusy("note");
    setError(null);
    const res = await fetch(`/api/admin/proposals/${proposal.id}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: noteBody.trim() }),
    });
    const data = await res.json();
    setBusy(null);
    if (!res.ok) {
      setError(data.error ?? "Note failed.");
      return;
    }
    setNoteBody("");
    onUpdated(data.proposal);
  }

  async function deleteNote(noteId: string) {
    if (!proposal) return;
    setBusy(noteId);
    setError(null);
    const res = await fetch(
      `/api/admin/proposals/${proposal.id}/notes/${noteId}`,
      {
        method: "DELETE",
      },
    );
    const data = await res.json();
    setBusy(null);
    if (!res.ok) {
      setError(data.error ?? "Delete failed.");
      return;
    }
    onUpdated({
      ...proposal,
      notes: proposal.notes?.filter((note) => note.id !== noteId),
    });
  }

  return (
    <AnimatePresence>
      {proposal ? (
        <>
          <motion.div
            className="fixed inset-0 z-20 bg-black/30"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <motion.aside
            className="fixed inset-y-0 right-0 z-30 flex w-full max-w-md flex-col overflow-y-auto border-l border-border bg-surface shadow-xl"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 34 }}
            role="dialog"
            aria-label={`Proposal from ${proposal.creatorHandle}`}
            data-testid="proposal-drawer"
          >
            <div className="flex items-start justify-between border-b border-border p-5">
              <div>
                <p className="text-lg font-semibold text-foreground">
                  @{proposal.creatorHandle}
                </p>
                <p className="text-sm text-muted-foreground">
                  {dmCreatorSubtitle(proposal)}
                </p>
                {proposal.source === "INSTAGRAM_DM" &&
                isPseudoHandle(proposal.creatorHandle) ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Handle derived from Instagram user ID. New DM submissions
                    resolve the real @username when Graph profile access is
                    available.
                  </p>
                ) : null}
                <div className="mt-2 flex flex-wrap gap-2">
                  <TierBadge tier={proposal.matchTier} />
                  <StatusBadge status={proposal.workflowStatus} />
                  <SourceBadge source={proposal.source} />
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="rounded-md p-1.5 text-muted-foreground hover:bg-surface-muted hover:text-foreground"
              >
                ✕
              </button>
            </div>

            <div className="space-y-5 p-5">
              <div className="rounded-xl bg-foreground p-4 text-white">
                <span className="text-xs uppercase tracking-wide text-white/60">
                  Calculated payout
                </span>
                <p className="tabular-nums mt-1 text-3xl font-semibold">
                  {formatCents(proposal.calculatedPayoutCents)}
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-3 text-sm">
                <Detail
                  label="Followers"
                  value={formatCompactNumber(proposal.followerCount)}
                />
                <Detail
                  label="Engagement"
                  value={formatEngagementRate(proposal.engagementRate)}
                />
                <Detail label="Reels" value={String(proposal.reelsCount)} />
                <Detail label="Stories" value={String(proposal.storiesCount)} />
                <Detail
                  label="Usage rights"
                  value={usageLabel(proposal.adUsageDays)}
                />
                <Detail label="Campaign" value={proposal.campaign.name} />
                {proposal.instagramScopedUserId ? (
                  <Detail
                    label="Instagram user ID"
                    value={proposal.instagramScopedUserId}
                  />
                ) : null}
                <Detail
                  label="Submitted"
                  value={formatDate(proposal.createdAt)}
                />
                {proposal.contactedAt ? (
                  <Detail
                    label="Contacted"
                    value={formatDate(proposal.contactedAt)}
                  />
                ) : null}
              </dl>

              <div className="rounded-xl border border-border bg-background p-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-foreground">
                    Assignment
                  </h3>
                  {!teamEnabled ? (
                    <span className="text-xs text-muted-foreground">
                      Team only
                    </span>
                  ) : null}
                </div>
                {teamEnabled ? (
                  <select
                    value={proposal.assignedToMember?.id ?? ""}
                    disabled={!canEdit || busy === "assignment"}
                    onChange={(event) => assign(event.target.value || null)}
                    className="mt-2 w-full rounded-md border border-border bg-surface px-2.5 py-2 text-sm text-foreground"
                  >
                    <option value="">Unassigned</option>
                    {teamMembers
                      .filter((member) => member.status === "ACTIVE")
                      .map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.name ?? member.email}
                        </option>
                      ))}
                  </select>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">
                    Upgrade to Team to assign proposals to teammates.
                  </p>
                )}
              </div>

              <div>
                <h3 className="mb-2 text-sm font-semibold text-foreground">
                  Actions
                </h3>
                <ProposalActionMenu
                  proposal={proposal}
                  canEdit={canEdit}
                  onUpdated={onUpdated}
                />
              </div>

              <div>
                <h3 className="mb-2 text-sm font-semibold text-foreground">
                  Shared notes
                </h3>
                {teamEnabled ? (
                  <div className="space-y-3">
                    {proposal.notes && proposal.notes.length > 0 ? (
                      <ul className="space-y-2">
                        {proposal.notes.map((note) => {
                          const canDelete =
                            canEdit &&
                            (currentMember.role === "OWNER" ||
                              note.author.id === currentMember.id);
                          return (
                            <li
                              key={note.id}
                              className="rounded-lg border border-border bg-background p-3"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <p className="text-xs font-medium text-foreground">
                                    {note.author.name ?? note.author.email}
                                  </p>
                                  <p className="text-[11px] text-muted-foreground">
                                    {formatDate(note.createdAt)}
                                  </p>
                                </div>
                                {canDelete ? (
                                  <button
                                    type="button"
                                    disabled={busy === note.id}
                                    onClick={() => deleteNote(note.id)}
                                    className="text-xs text-muted-foreground hover:text-danger"
                                  >
                                    Delete
                                  </button>
                                ) : null}
                              </div>
                              <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">
                                {note.body}
                              </p>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        No shared notes yet.
                      </p>
                    )}

                    {canEdit ? (
                      <div className="space-y-2">
                        <textarea
                          value={noteBody}
                          onChange={(event) => setNoteBody(event.target.value)}
                          rows={3}
                          maxLength={2000}
                          placeholder="Add a note for your team…"
                          className="w-full resize-none rounded-md border border-border bg-surface px-2.5 py-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        />
                        <button
                          type="button"
                          disabled={
                            busy === "note" || noteBody.trim().length === 0
                          }
                          onClick={addNote}
                          className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-50"
                        >
                          {busy === "note" ? "Adding…" : "Add note"}
                        </button>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Upgrade to Team to keep shared notes on proposals.
                  </p>
                )}
                {error ? (
                  <p className="mt-2 text-xs text-danger" role="alert">
                    {error}
                  </p>
                ) : null}
              </div>

              {proposal.events && proposal.events.length > 0 ? (
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-foreground">
                    History
                  </h3>
                  <ul className="space-y-2">
                    {proposal.events.map((event) => (
                      <li
                        key={event.id}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="font-medium text-foreground">
                          {event.type.replace(/_/g, " ").toLowerCase()}
                          {event.actorMember
                            ? ` by ${
                                event.actorMember.name ??
                                event.actorMember.email
                              }`
                            : ""}
                        </span>
                        <span className="text-muted-foreground">
                          {formatDate(event.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </motion.aside>
        </>
      ) : null}
    </AnimatePresence>
  );
}

function dmCreatorSubtitle(proposal: AdminProposal): string {
  if (proposal.source !== "INSTAGRAM_DM") {
    const name = proposal.creatorName ?? "—";
    const contact = proposal.creatorEmail ?? "—";
    return `${name} · ${contact}`;
  }
  if (proposal.creatorName && proposal.creatorEmail) {
    return `${proposal.creatorName} · ${proposal.creatorEmail}`;
  }
  if (proposal.creatorName) return proposal.creatorName;
  if (proposal.creatorEmail) return proposal.creatorEmail;
  return "Submitted via Instagram DM";
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium text-foreground">{value}</dd>
    </div>
  );
}
