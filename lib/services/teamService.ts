import { createHash, randomBytes } from "node:crypto";
import {
  BrandInvitationStatus,
  BrandMemberStatus,
  BrandRole,
  UserType,
  type BrandInvitation,
  type BrandMember,
  type User,
} from "@prisma/client";

import { appBaseUrl } from "@/lib/billing/stripe";
import { prisma } from "@/lib/prisma";
import type { PlanEntitlements } from "@/lib/marketing/plans";
import { notifyInviteCreated } from "@/lib/services/teamNotificationService";

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

type MemberWithUser = BrandMember & {
  user: Pick<User, "id" | "name" | "email">;
};

type InvitationView = Pick<
  BrandInvitation,
  "id" | "email" | "role" | "status" | "expiresAt" | "createdAt"
>;

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function createInviteToken(): string {
  return randomBytes(32).toString("base64url");
}

export function serializeTeamMember(member: MemberWithUser) {
  return {
    id: member.id,
    userId: member.userId,
    name: member.user.name,
    email: member.user.email,
    role: member.role,
    status: member.status,
    joinedAt: member.joinedAt.toISOString(),
    removedAt: member.removedAt?.toISOString() ?? null,
  };
}

export function serializeInvitation(invitation: InvitationView) {
  return {
    id: invitation.id,
    email: invitation.email,
    role: invitation.role,
    status: invitation.status,
    expiresAt: invitation.expiresAt.toISOString(),
    createdAt: invitation.createdAt.toISOString(),
  };
}

export type SerializedTeamMember = ReturnType<typeof serializeTeamMember>;
export type SerializedInvitation = ReturnType<typeof serializeInvitation>;

export async function getTeamSeatUsage(brandId: string) {
  const [activeMembers, pendingInvites] = await Promise.all([
    prisma.brandMember.count({
      where: { brandId, status: BrandMemberStatus.ACTIVE },
    }),
    prisma.brandInvitation.count({
      where: { brandId, status: BrandInvitationStatus.PENDING },
    }),
  ]);

  return {
    activeMembers,
    pendingInvites,
    usedSeats: activeMembers + pendingInvites,
  };
}

export async function listTeam(brandId: string, opts: { includeInvites: boolean }) {
  const [members, invitations] = await Promise.all([
    prisma.brandMember.findMany({
      where: { brandId },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: [
        { status: "asc" },
        { role: "asc" },
        { joinedAt: "asc" },
      ],
    }),
    opts.includeInvites
      ? prisma.brandInvitation.findMany({
          where: { brandId, status: BrandInvitationStatus.PENDING },
          select: {
            id: true,
            email: true,
            role: true,
            status: true,
            expiresAt: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
  ]);

  return {
    members: members.map(serializeTeamMember),
    invitations: invitations.map(serializeInvitation),
  };
}

export type InviteResult =
  | {
      ok: true;
      invitation: SerializedInvitation;
      inviteUrl: string;
      usedSeats: number;
    }
  | {
      ok: false;
      reason:
        | "SEAT_LIMIT"
        | "PENDING_INVITE_EXISTS"
        | "ALREADY_MEMBER"
        | "WRONG_ACCOUNT_TYPE";
      limit?: number;
      usedSeats?: number;
    };

export async function inviteTeamMember(input: {
  brandId: string;
  actorMemberId: string;
  entitlements: PlanEntitlements;
  email: string;
  role: BrandRole;
}): Promise<InviteResult> {
  const normalizedEmail = normalizeEmail(input.email);
  const usage = await getTeamSeatUsage(input.brandId);

  if (usage.usedSeats >= input.entitlements.seats) {
    return {
      ok: false,
      reason: "SEAT_LIMIT",
      limit: input.entitlements.seats,
      usedSeats: usage.usedSeats,
    };
  }

  const [pendingInvite, existingUser] = await Promise.all([
    prisma.brandInvitation.findFirst({
      where: {
        brandId: input.brandId,
        normalizedEmail,
        status: BrandInvitationStatus.PENDING,
      },
    }),
    prisma.user.findUnique({ where: { email: normalizedEmail } }),
  ]);

  if (pendingInvite) return { ok: false, reason: "PENDING_INVITE_EXISTS" };
  if (existingUser?.userType !== undefined && existingUser.userType !== UserType.BRAND) {
    return { ok: false, reason: "WRONG_ACCOUNT_TYPE" };
  }

  if (existingUser) {
    const existingMember = await prisma.brandMember.findUnique({
      where: {
        brandId_userId: { brandId: input.brandId, userId: existingUser.id },
      },
    });
    if (existingMember?.status === BrandMemberStatus.ACTIVE) {
      return { ok: false, reason: "ALREADY_MEMBER" };
    }
  }

  const token = createInviteToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + INVITE_TTL_MS);

  const invitation = await prisma.$transaction(async (tx) => {
    const created = await tx.brandInvitation.create({
      data: {
        brandId: input.brandId,
        email: input.email.trim(),
        normalizedEmail,
        role: input.role,
        tokenHash,
        invitedById: input.actorMemberId,
        expiresAt,
      },
    });

    await tx.brandActivityEvent.create({
      data: {
        brandId: input.brandId,
        actorMemberId: input.actorMemberId,
        type: "MEMBER_INVITED",
        metadata: {
          invitationId: created.id,
          email: created.email,
          role: created.role,
        },
      },
    });

    return created;
  });

  await notifyInviteCreated({
    brandId: input.brandId,
    recipientId: input.actorMemberId,
    invitationId: invitation.id,
    email: invitation.email,
  });

  return {
    ok: true,
    invitation: serializeInvitation(invitation),
    inviteUrl: `${appBaseUrl()}/team/invitations/accept?token=${encodeURIComponent(
      token,
    )}`,
    usedSeats: usage.usedSeats + 1,
  };
}

export async function revokeInvitation(input: {
  brandId: string;
  actorMemberId: string;
  invitationId: string;
}) {
  const invitation = await prisma.brandInvitation.findFirst({
    where: {
      id: input.invitationId,
      brandId: input.brandId,
      status: BrandInvitationStatus.PENDING,
    },
  });
  if (!invitation) return { error: "NOT_FOUND" } as const;

  await prisma.$transaction([
    prisma.brandInvitation.update({
      where: { id: invitation.id },
      data: {
        status: BrandInvitationStatus.REVOKED,
        revokedAt: new Date(),
      },
    }),
    prisma.brandActivityEvent.create({
      data: {
        brandId: input.brandId,
        actorMemberId: input.actorMemberId,
        type: "INVITATION_REVOKED",
        metadata: { invitationId: invitation.id, email: invitation.email },
      },
    }),
  ]);

  return { ok: true } as const;
}

async function countOtherActiveOwners(brandId: string, memberId: string) {
  return prisma.brandMember.count({
    where: {
      brandId,
      id: { not: memberId },
      role: BrandRole.OWNER,
      status: BrandMemberStatus.ACTIVE,
    },
  });
}

export async function updateMemberRole(input: {
  brandId: string;
  actorMemberId: string;
  memberId: string;
  role: BrandRole;
}) {
  const member = await prisma.brandMember.findFirst({
    where: {
      id: input.memberId,
      brandId: input.brandId,
      status: BrandMemberStatus.ACTIVE,
    },
  });
  if (!member) return { error: "NOT_FOUND" } as const;

  if (member.role === BrandRole.OWNER && input.role !== BrandRole.OWNER) {
    const otherOwners = await countOtherActiveOwners(input.brandId, member.id);
    if (otherOwners === 0) return { error: "LAST_OWNER" } as const;
  }

  const updated = await prisma.$transaction(async (tx) => {
    const changed = await tx.brandMember.update({
      where: { id: member.id },
      data: { role: input.role },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    await tx.brandActivityEvent.create({
      data: {
        brandId: input.brandId,
        actorMemberId: input.actorMemberId,
        type: "ROLE_CHANGED",
        metadata: {
          memberId: member.id,
          from: member.role,
          to: input.role,
        },
      },
    });
    return changed;
  });

  return { member: serializeTeamMember(updated) };
}

export async function removeMember(input: {
  brandId: string;
  actorMemberId: string;
  memberId: string;
}) {
  if (input.memberId === input.actorMemberId) {
    return { error: "CANNOT_REMOVE_SELF" } as const;
  }

  const member = await prisma.brandMember.findFirst({
    where: {
      id: input.memberId,
      brandId: input.brandId,
      status: BrandMemberStatus.ACTIVE,
    },
  });
  if (!member) return { error: "NOT_FOUND" } as const;

  if (member.role === BrandRole.OWNER) {
    const otherOwners = await countOtherActiveOwners(input.brandId, member.id);
    if (otherOwners === 0) return { error: "LAST_OWNER" } as const;
  }

  await prisma.$transaction([
    prisma.brandMember.update({
      where: { id: member.id },
      data: {
        status: BrandMemberStatus.REMOVED,
        removedAt: new Date(),
        removedById: input.actorMemberId,
      },
    }),
    prisma.proposal.updateMany({
      where: {
        assignedToMemberId: member.id,
        campaign: { brandId: input.brandId },
      },
      data: {
        assignedToMemberId: null,
        assignedByMemberId: input.actorMemberId,
        assignedAt: new Date(),
      },
    }),
    prisma.brandActivityEvent.create({
      data: {
        brandId: input.brandId,
        actorMemberId: input.actorMemberId,
        type: "MEMBER_REMOVED",
        metadata: { memberId: member.id },
      },
    }),
  ]);

  return { ok: true } as const;
}

export type AcceptInvitationResult =
  | { ok: true; brandId: string }
  | {
      ok: false;
      reason:
        | "NOT_FOUND"
        | "EXPIRED"
        | "EMAIL_MISMATCH"
        | "WRONG_ACCOUNT_TYPE"
        | "DIFFERENT_BRAND";
    };

export async function acceptInvitationForUser(input: {
  token: string;
  userId: string;
  email: string;
}): Promise<AcceptInvitationResult> {
  const tokenHash = hashToken(input.token);
  const normalizedEmail = normalizeEmail(input.email);

  const invitation = await prisma.brandInvitation.findUnique({
    where: { tokenHash },
  });
  if (!invitation || invitation.status !== BrandInvitationStatus.PENDING) {
    return { ok: false, reason: "NOT_FOUND" };
  }

  if (invitation.expiresAt.getTime() <= Date.now()) {
    await prisma.brandInvitation.update({
      where: { id: invitation.id },
      data: { status: BrandInvitationStatus.EXPIRED },
    });
    return { ok: false, reason: "EXPIRED" };
  }

  if (invitation.normalizedEmail !== normalizedEmail) {
    return { ok: false, reason: "EMAIL_MISMATCH" };
  }

  const user = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!user || user.userType !== UserType.BRAND) {
    return { ok: false, reason: "WRONG_ACCOUNT_TYPE" };
  }
  if (user.brandId && user.brandId !== invitation.brandId) {
    return { ok: false, reason: "DIFFERENT_BRAND" };
  }

  await prisma.$transaction(async (tx) => {
    const member = await tx.brandMember.upsert({
      where: {
        brandId_userId: {
          brandId: invitation.brandId,
          userId: input.userId,
        },
      },
      update: {
        role: invitation.role,
        status: BrandMemberStatus.ACTIVE,
        removedAt: null,
        removedById: null,
      },
      create: {
        brandId: invitation.brandId,
        userId: input.userId,
        role: invitation.role,
      },
    });

    await tx.user.update({
      where: { id: input.userId },
      data: { brandId: invitation.brandId },
    });

    await tx.brandInvitation.update({
      where: { id: invitation.id },
      data: {
        status: BrandInvitationStatus.ACCEPTED,
        acceptedById: member.id,
        acceptedAt: new Date(),
      },
    });

    await tx.brandActivityEvent.create({
      data: {
        brandId: invitation.brandId,
        actorMemberId: member.id,
        type: "MEMBER_JOINED",
        metadata: { invitationId: invitation.id },
      },
    });
  });

  return { ok: true, brandId: invitation.brandId };
}
