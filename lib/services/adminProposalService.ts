import {
  BrandMemberStatus,
  Prisma,
  type BrandMember,
  type Proposal,
  type ProposalEvent,
  type ProposalNote,
  type User,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  isWithinMessagingWindow,
  sendDm,
} from "@/lib/instagram/messagingService";
import { decToNum } from "./campaignService";
import type {
  BulkProposalActionInput,
  BulkProposalExportInput,
  ProposalFilters,
  UpdateProposalInput,
} from "@/lib/validation/proposalSchemas";
import {
  notifyBulkActionCompleted,
  notifyProposalAssigned,
  notifyProposalNoteAdded,
} from "@/lib/services/teamNotificationService";

type ProposalWithCampaign = Proposal & {
  campaign: { id: string; name: string };
};

type MemberSummary = BrandMember & {
  user: Pick<User, "name" | "email">;
};

type ProposalNoteWithAuthor = ProposalNote & {
  author: MemberSummary;
};

type ProposalEventWithActor = ProposalEvent & {
  actorMember?: MemberSummary | null;
};

function serializeMemberSummary(member: MemberSummary) {
  return {
    id: member.id,
    name: member.user.name,
    email: member.user.email,
    role: member.role,
    status: member.status,
  };
}

export function serializeProposal(
  proposal: ProposalWithCampaign & {
    assignedToMember?: MemberSummary | null;
    notes?: ProposalNoteWithAuthor[];
    events?: ProposalEventWithActor[];
  },
) {
  return {
    id: proposal.id,
    campaign: proposal.campaign,
    source: proposal.source,
    instagramScopedUserId: proposal.instagramScopedUserId,
    creatorHandle: proposal.creatorHandle,
    creatorName: proposal.creatorName,
    creatorEmail: proposal.creatorEmail,
    followerCount: proposal.followerCount,
    engagementRate: decToNum(proposal.engagementRate),
    reelsCount: proposal.reelsCount,
    storiesCount: proposal.storiesCount,
    adUsageDays: proposal.adUsageDays,
    calculatedPayoutCents: proposal.calculatedPayoutCents,
    matchTier: proposal.matchTier,
    workflowStatus: proposal.workflowStatus,
    contactedAt: proposal.contactedAt?.toISOString() ?? null,
    approvedAt: proposal.approvedAt?.toISOString() ?? null,
    rejectedAt: proposal.rejectedAt?.toISOString() ?? null,
    adminNotes: proposal.adminNotes,
    assignedToMember: proposal.assignedToMember
      ? serializeMemberSummary(proposal.assignedToMember)
      : null,
    assignedAt: proposal.assignedAt?.toISOString() ?? null,
    notes: proposal.notes?.map((note) => ({
      id: note.id,
      body: note.body,
      author: serializeMemberSummary(note.author),
      deletedAt: note.deletedAt?.toISOString() ?? null,
      createdAt: note.createdAt.toISOString(),
      updatedAt: note.updatedAt.toISOString(),
    })),
    createdAt: proposal.createdAt.toISOString(),
    updatedAt: proposal.updatedAt.toISOString(),
    events: proposal.events?.map((event) => ({
      id: event.id,
      type: event.type,
      metadata: event.metadata,
      actorMember: event.actorMember
        ? serializeMemberSummary(event.actorMember)
        : null,
      createdAt: event.createdAt.toISOString(),
    })),
  };
}

export type SerializedProposal = ReturnType<typeof serializeProposal>;

export function buildProposalWhere(
  brandId: string,
  filters: ProposalFilters,
  opts: { currentMemberId?: string } = {},
): Prisma.ProposalWhereInput {
  const where: Prisma.ProposalWhereInput = {
    campaign: { brandId },
  };

  if (filters.matchTier) where.matchTier = filters.matchTier;
  if (filters.workflowStatus) where.workflowStatus = filters.workflowStatus;
  if (filters.campaignId) where.campaignId = filters.campaignId;
  if (filters.assignedTo === "me" && opts.currentMemberId) {
    where.assignedToMemberId = opts.currentMemberId;
  } else if (filters.assignedTo === "unassigned") {
    where.assignedToMemberId = null;
  } else if (filters.assignedTo) {
    where.assignedToMemberId = filters.assignedTo;
  }

  if (filters.q) {
    where.OR = [
      { creatorHandle: { contains: filters.q, mode: "insensitive" } },
      { creatorEmail: { contains: filters.q, mode: "insensitive" } },
      { creatorName: { contains: filters.q, mode: "insensitive" } },
    ];
  }

  if (filters.from || filters.to) {
    where.createdAt = {};
    if (filters.from) where.createdAt.gte = new Date(filters.from);
    if (filters.to) where.createdAt.lte = new Date(filters.to);
  }

  return where;
}

export async function listProposals(
  brandId: string,
  filters: ProposalFilters,
  opts: { currentMemberId?: string } = {},
) {
  const proposals = await prisma.proposal.findMany({
    where: buildProposalWhere(brandId, filters, opts),
    include: proposalListInclude,
    orderBy: { createdAt: "desc" },
  });
  return proposals.map((p) => serializeProposal(p));
}

const memberSummaryInclude = {
  user: { select: { name: true, email: true } },
} satisfies Prisma.BrandMemberInclude;

const proposalListInclude = {
  campaign: { select: { id: true, name: true } },
  assignedToMember: { include: memberSummaryInclude },
  notes: {
    where: { deletedAt: null },
    include: { author: { include: memberSummaryInclude } },
    orderBy: { createdAt: "asc" },
  },
  events: {
    include: { actorMember: { include: memberSummaryInclude } },
    orderBy: { createdAt: "desc" },
  },
} satisfies Prisma.ProposalInclude;

export async function getProposal(brandId: string, proposalId: string) {
  const proposal = await prisma.proposal.findFirst({
    where: { id: proposalId, campaign: { brandId } },
    include: proposalListInclude,
  });
  if (!proposal) return null;
  return serializeProposal(proposal);
}

async function ownsProposal(brandId: string, proposalId: string) {
  const found = await prisma.proposal.findFirst({
    where: { id: proposalId, campaign: { brandId } },
    select: { id: true, workflowStatus: true, matchTier: true },
  });
  return found;
}

export async function updateProposal(
  brandId: string,
  proposalId: string,
  input: UpdateProposalInput,
  actorMemberId?: string,
) {
  const current = await ownsProposal(brandId, proposalId);
  if (!current) return { error: "NOT_FOUND" } as const;

  const data: Prisma.ProposalUpdateInput = {};
  if (input.matchTier !== undefined) data.matchTier = input.matchTier;
  if (input.adminNotes !== undefined) data.adminNotes = input.adminNotes;

  if (input.workflowStatus !== undefined) {
    data.workflowStatus = input.workflowStatus;
    if (input.workflowStatus === "CONTACTED") data.contactedAt = new Date();
    if (input.workflowStatus === "APPROVED") data.approvedAt = new Date();
    if (input.workflowStatus === "REJECTED") data.rejectedAt = new Date();
  }

  const proposal = await prisma.proposal.update({
    where: { id: proposalId },
    data: {
      ...data,
      events: {
        create: {
          type: "STATUS_CHANGED",
          actorMemberId,
          metadata: {
            from: {
              workflowStatus: current.workflowStatus,
              matchTier: current.matchTier,
            },
            to: {
              workflowStatus: input.workflowStatus ?? current.workflowStatus,
              matchTier: input.matchTier ?? current.matchTier,
            },
          },
        },
      },
    },
    include: proposalListInclude,
  });

  return { proposal: serializeProposal(proposal) };
}

type WorkflowAction = "approve" | "reject" | "mark-contacted";

const actionConfig: Record<
  WorkflowAction,
  {
    status: "APPROVED" | "REJECTED" | "CONTACTED";
    timestampField: "approvedAt" | "rejectedAt" | "contactedAt";
    eventType: "APPROVED" | "REJECTED" | "CONTACTED";
  }
> = {
  approve: {
    status: "APPROVED",
    timestampField: "approvedAt",
    eventType: "APPROVED",
  },
  reject: {
    status: "REJECTED",
    timestampField: "rejectedAt",
    eventType: "REJECTED",
  },
  "mark-contacted": {
    status: "CONTACTED",
    timestampField: "contactedAt",
    eventType: "CONTACTED",
  },
};

export async function applyWorkflowAction(
  brandId: string,
  proposalId: string,
  action: WorkflowAction,
  actorMemberId?: string,
) {
  const current = await ownsProposal(brandId, proposalId);
  if (!current) return { error: "NOT_FOUND" } as const;

  const cfg = actionConfig[action];
  const proposal = await prisma.proposal.update({
    where: { id: proposalId },
    data: {
      workflowStatus: cfg.status,
      [cfg.timestampField]: new Date(),
      events: { create: { type: cfg.eventType, actorMemberId } },
    },
    include: proposalListInclude,
  });

  return { proposal: serializeProposal(proposal) };
}

export async function assignProposal(input: {
  brandId: string;
  proposalId: string;
  actorMemberId: string;
  assignedToMemberId: string | null;
}) {
  const proposal = await prisma.proposal.findFirst({
    where: { id: input.proposalId, campaign: { brandId: input.brandId } },
    select: {
      id: true,
      creatorHandle: true,
      assignedToMemberId: true,
    },
  });
  if (!proposal) return { error: "NOT_FOUND" } as const;

  if (input.assignedToMemberId) {
    const assignee = await prisma.brandMember.findFirst({
      where: {
        id: input.assignedToMemberId,
        brandId: input.brandId,
        status: BrandMemberStatus.ACTIVE,
      },
      select: { id: true },
    });
    if (!assignee) return { error: "INVALID_ASSIGNEE" } as const;
  }

  const updated = await prisma.proposal.update({
    where: { id: proposal.id },
    data: {
      assignedToMemberId: input.assignedToMemberId,
      assignedByMemberId: input.actorMemberId,
      assignedAt: new Date(),
      events: {
        create: {
          type: input.assignedToMemberId ? "ASSIGNED" : "UNASSIGNED",
          actorMemberId: input.actorMemberId,
          metadata: {
            from: proposal.assignedToMemberId,
            to: input.assignedToMemberId,
          },
        },
      },
    },
    include: proposalListInclude,
  });

  if (
    input.assignedToMemberId &&
    input.assignedToMemberId !== input.actorMemberId
  ) {
    await notifyProposalAssigned({
      brandId: input.brandId,
      recipientId: input.assignedToMemberId,
      proposalId: proposal.id,
      creatorHandle: proposal.creatorHandle,
    });
  }

  return { proposal: serializeProposal(updated) };
}

export async function addProposalNote(input: {
  brandId: string;
  proposalId: string;
  actorMemberId: string;
  body: string;
}) {
  const proposal = await prisma.proposal.findFirst({
    where: { id: input.proposalId, campaign: { brandId: input.brandId } },
    select: {
      id: true,
      creatorHandle: true,
      assignedToMemberId: true,
    },
  });
  if (!proposal) return { error: "NOT_FOUND" } as const;

  const note = await prisma.$transaction(async (tx) => {
    const created = await tx.proposalNote.create({
      data: {
        proposalId: proposal.id,
        authorId: input.actorMemberId,
        body: input.body,
      },
    });
    await tx.proposalEvent.create({
      data: {
        proposalId: proposal.id,
        type: "NOTE_ADDED",
        actorMemberId: input.actorMemberId,
        metadata: { noteId: created.id },
      },
    });
    return created;
  });

  if (
    proposal.assignedToMemberId &&
    proposal.assignedToMemberId !== input.actorMemberId
  ) {
    await notifyProposalNoteAdded({
      brandId: input.brandId,
      recipientId: proposal.assignedToMemberId,
      proposalId: proposal.id,
      noteId: note.id,
      creatorHandle: proposal.creatorHandle,
    });
  }

  const updated = await prisma.proposal.findUnique({
    where: { id: proposal.id },
    include: proposalListInclude,
  });

  return { proposal: serializeProposal(updated!) };
}

export async function deleteProposalNote(input: {
  brandId: string;
  proposalId: string;
  noteId: string;
  actorMemberId: string;
  actorRole: "OWNER" | "MEMBER" | "VIEWER";
}) {
  const note = await prisma.proposalNote.findFirst({
    where: {
      id: input.noteId,
      proposalId: input.proposalId,
      proposal: { campaign: { brandId: input.brandId } },
      deletedAt: null,
    },
    select: { id: true, authorId: true },
  });
  if (!note) return { error: "NOT_FOUND" } as const;

  if (note.authorId !== input.actorMemberId && input.actorRole !== "OWNER") {
    return { error: "FORBIDDEN" } as const;
  }

  await prisma.$transaction([
    prisma.proposalNote.update({
      where: { id: note.id },
      data: { deletedAt: new Date() },
    }),
    prisma.proposalEvent.create({
      data: {
        proposalId: input.proposalId,
        type: "NOTE_DELETED",
        actorMemberId: input.actorMemberId,
        metadata: { noteId: note.id },
      },
    }),
  ]);

  return { ok: true } as const;
}

export async function applyBulkProposalAction(input: {
  brandId: string;
  actorMemberId: string;
  bulk: BulkProposalActionInput;
}) {
  const uniqueIds = [...new Set(input.bulk.proposalIds)];
  const proposals = await prisma.proposal.findMany({
    where: { id: { in: uniqueIds }, campaign: { brandId: input.brandId } },
    select: { id: true },
  });
  if (proposals.length !== uniqueIds.length) {
    return { error: "NOT_FOUND" } as const;
  }

  const isApprove = input.bulk.action === "approve";
  const workflowStatus = isApprove ? "APPROVED" : "REJECTED";
  const timestampField = isApprove ? "approvedAt" : "rejectedAt";
  const eventType = isApprove ? "BULK_APPROVED" : "BULK_REJECTED";

  await prisma.$transaction([
    prisma.proposal.updateMany({
      where: { id: { in: uniqueIds }, campaign: { brandId: input.brandId } },
      data: {
        workflowStatus,
        [timestampField]: new Date(),
      },
    }),
    prisma.proposalEvent.createMany({
      data: uniqueIds.map((proposalId) => ({
        proposalId,
        type: eventType,
        actorMemberId: input.actorMemberId,
        metadata: { action: input.bulk.action },
      })),
    }),
  ]);

  await notifyBulkActionCompleted({
    brandId: input.brandId,
    recipientId: input.actorMemberId,
    action: input.bulk.action,
    count: uniqueIds.length,
  });

  const updated = await prisma.proposal.findMany({
    where: { id: { in: uniqueIds } },
    include: proposalListInclude,
    orderBy: { createdAt: "desc" },
  });

  return { proposals: updated.map((proposal) => serializeProposal(proposal)) };
}

export async function listProposalsByIdsForExport(
  brandId: string,
  input: BulkProposalExportInput,
) {
  const uniqueIds = [...new Set(input.proposalIds)];
  const proposals = await prisma.proposal.findMany({
    where: { id: { in: uniqueIds }, campaign: { brandId } },
    include: proposalListInclude,
    orderBy: { createdAt: "desc" },
  });
  if (proposals.length !== uniqueIds.length) {
    return { error: "NOT_FOUND" } as const;
  }
  return { proposals: proposals.map((proposal) => serializeProposal(proposal)) };
}

export async function buildEmailIntent(
  brandId: string,
  proposalId: string,
  actorMemberId?: string,
) {
  const proposal = await prisma.proposal.findFirst({
    where: { id: proposalId, campaign: { brandId } },
    include: { campaign: { select: { id: true, name: true } } },
  });
  if (!proposal) return { error: "NOT_FOUND" } as const;
  if (!proposal.creatorEmail) return { error: "NO_EMAIL" } as const;

  const subject = `Collab opportunity: ${proposal.campaign.name}`;
  const body = `Hi ${proposal.creatorName ?? proposal.creatorHandle},\n\nThanks for your interest in ${proposal.campaign.name}. We'd love to chat about working together.\n`;
  const mailto = `mailto:${proposal.creatorEmail}?subject=${encodeURIComponent(
    subject,
  )}&body=${encodeURIComponent(body)}`;

  await prisma.proposalEvent.create({
    data: {
      proposalId,
      type: "EMAIL_OPENED",
      actorMemberId,
      metadata: { subject },
    },
  });

  return { mailto, creatorEmail: proposal.creatorEmail };
}

export type SendInstagramReplyResult =
  | { ok: true }
  | {
      ok: false;
      reason: "NOT_FOUND" | "NO_IGSID" | "WINDOW_CLOSED" | "SEND_FAILED";
      message: string;
    };

/** Send an admin-composed DM to the proposal's creator via Instagram. */
export async function sendInstagramReply(
  brandId: string,
  proposalId: string,
  text: string,
  actorMemberId?: string,
): Promise<SendInstagramReplyResult> {
  const proposal = await prisma.proposal.findFirst({
    where: { id: proposalId, campaign: { brandId } },
    select: { id: true, instagramScopedUserId: true },
  });
  if (!proposal) {
    return { ok: false, reason: "NOT_FOUND", message: "Proposal not found." };
  }
  if (!proposal.instagramScopedUserId) {
    return {
      ok: false,
      reason: "NO_IGSID",
      message: "This proposal has no Instagram contact.",
    };
  }

  // Enforce Meta's 24h standard messaging window using the conversation's last
  // inbound timestamp (PRD section 11). Outside the window, sends are blocked.
  const conversation = await prisma.instagramConversation.findFirst({
    where: { brandId, instagramScopedUserId: proposal.instagramScopedUserId },
    orderBy: { lastInboundAt: "desc" },
    select: { lastInboundAt: true },
  });
  if (!isWithinMessagingWindow(conversation?.lastInboundAt ?? null)) {
    return {
      ok: false,
      reason: "WINDOW_CLOSED",
      message:
        "The 24-hour messaging window has closed. The creator must message again first.",
    };
  }

  const result = await sendDm(brandId, proposal.instagramScopedUserId, text);
  if (!result.ok) {
    return { ok: false, reason: "SEND_FAILED", message: result.error };
  }

  await prisma.proposalEvent.create({
    data: {
      proposalId,
      type: "INSTAGRAM_REPLY",
      actorMemberId,
      metadata: { messageId: result.messageId, text },
    },
  });

  return { ok: true };
}
