import { ZodError } from "zod";
import { BrandMemberStatus, BrandRole } from "@prisma/client";
import { auth } from "@/auth";
import { getBrandBillingAccess } from "@/lib/billing/getBrandBilling";
import type { PlanEntitlements, PlanId } from "@/lib/marketing/plans";
import { prisma } from "@/lib/prisma";
import { canRole, type BrandPermission } from "@/lib/team/permissions";

export function jsonOk<T>(data: T, init?: ResponseInit): Response {
  return Response.json(data, init);
}

export function jsonError(
  message: string,
  status: number,
  extra?: Record<string, unknown>,
): Response {
  return Response.json({ error: message, ...extra }, { status });
}

/** Turn a ZodError into a 400 response with field-level messages. */
export function zodErrorResponse(error: ZodError): Response {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return Response.json(
    { error: "Validation failed", fieldErrors },
    { status: 400 },
  );
}

export type AdminContext = {
  userId: string;
  brandId: string;
  email: string;
};

export type BrandMemberContext = AdminContext & {
  memberId: string;
  role: BrandRole;
  planId: PlanId | null;
  entitlements: PlanEntitlements | null;
};

/**
 * Authoritative admin guard for route handlers. Returns the admin context, or a
 * 401 Response when there is no valid session. Usage:
 *
 *   const ctx = await requireAdmin();
 *   if (ctx instanceof Response) return ctx;
 */
export async function requireAdmin(): Promise<AdminContext | Response> {
  const session = await auth();
  if (
    !session?.user?.id ||
    session.user.userType !== "BRAND" ||
    !session.user.brandId
  ) {
    return jsonError("Unauthorized", 401);
  }
  return {
    userId: session.user.id,
    brandId: session.user.brandId,
    email: session.user.email ?? "",
  };
}

async function ensureActiveBrandMember(
  admin: AdminContext,
): Promise<
  | {
      id: string;
      role: BrandRole;
    }
  | Response
> {
  const existing = await prisma.brandMember.findUnique({
    where: { brandId_userId: { brandId: admin.brandId, userId: admin.userId } },
    select: { id: true, role: true, status: true },
  });

  if (existing) {
    if (existing.status !== BrandMemberStatus.ACTIVE) {
      return jsonError("Forbidden", 403);
    }
    return { id: existing.id, role: existing.role };
  }

  // Compatibility for brands created before the membership migration runs.
  const created = await prisma.brandMember.create({
    data: {
      brandId: admin.brandId,
      userId: admin.userId,
      role: BrandRole.OWNER,
    },
    select: { id: true, role: true },
  });

  return created;
}

/**
 * Role-aware admin guard for Team features and proposal mutations. Existing
 * sessions still carry `brandId`; BrandMember is the source of role truth.
 */
export async function requireBrandMember(
  permission?: BrandPermission,
): Promise<BrandMemberContext | Response> {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;

  const member = await ensureActiveBrandMember(admin);
  if (member instanceof Response) return member;

  if (permission && !canRole(member.role, permission)) {
    return jsonError("Forbidden", 403);
  }

  const access = await getBrandBillingAccess(admin.brandId);
  return {
    ...admin,
    memberId: member.id,
    role: member.role,
    planId: access.ok ? access.planId : null,
    entitlements: access.ok ? access.entitlements : null,
  };
}

export function requireTeamEntitlement(
  ctx: BrandMemberContext,
  feature: "teamCollaboration" | "bulkActions" = "teamCollaboration",
): Response | null {
  if (!ctx.entitlements?.[feature]) {
    return jsonError("Upgrade to Team to use collaboration features.", 403, {
      code: "TEAM_REQUIRED",
    });
  }
  return null;
}

export type CreatorContext = {
  userId: string;
  email: string;
  creatorProfileId?: string;
};

export async function requireCreator(): Promise<CreatorContext | Response> {
  const session = await auth();
  if (!session?.user?.id || session.user.userType !== "CREATOR") {
    return jsonError("Unauthorized", 401);
  }
  return {
    userId: session.user.id,
    email: session.user.email ?? "",
    creatorProfileId: session.user.creatorProfileId,
  };
}
