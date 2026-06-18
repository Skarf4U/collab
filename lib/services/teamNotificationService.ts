import { Prisma, type NotificationType } from "@prisma/client";

import { prisma } from "@/lib/prisma";

type NotifyInput = {
  brandId: string;
  recipientId: string;
  type: NotificationType;
  metadata?: Prisma.InputJsonValue;
};

export async function createBrandNotification({
  brandId,
  recipientId,
  type,
  metadata,
}: NotifyInput) {
  return prisma.brandNotification.create({
    data: {
      brandId,
      recipientId,
      type,
      metadata: metadata ?? Prisma.JsonNull,
    },
  });
}

export async function notifyInviteCreated(input: {
  brandId: string;
  recipientId: string;
  invitationId: string;
  email: string;
}) {
  await createBrandNotification({
    brandId: input.brandId,
    recipientId: input.recipientId,
    type: "INVITE_SENT",
    metadata: {
      invitationId: input.invitationId,
      email: input.email,
    },
  });
}

export async function notifyProposalAssigned(input: {
  brandId: string;
  recipientId: string;
  proposalId: string;
  creatorHandle: string;
}) {
  await createBrandNotification({
    brandId: input.brandId,
    recipientId: input.recipientId,
    type: "PROPOSAL_ASSIGNED",
    metadata: {
      proposalId: input.proposalId,
      creatorHandle: input.creatorHandle,
    },
  });
}

export async function notifyProposalNoteAdded(input: {
  brandId: string;
  recipientId: string;
  proposalId: string;
  noteId: string;
  creatorHandle: string;
}) {
  await createBrandNotification({
    brandId: input.brandId,
    recipientId: input.recipientId,
    type: "PROPOSAL_NOTE_ADDED",
    metadata: {
      proposalId: input.proposalId,
      noteId: input.noteId,
      creatorHandle: input.creatorHandle,
    },
  });
}

export async function notifyBulkActionCompleted(input: {
  brandId: string;
  recipientId: string;
  action: "approve" | "reject" | "export";
  count: number;
}) {
  await createBrandNotification({
    brandId: input.brandId,
    recipientId: input.recipientId,
    type: "BULK_ACTION_COMPLETED",
    metadata: {
      action: input.action,
      count: input.count,
    },
  });
}
