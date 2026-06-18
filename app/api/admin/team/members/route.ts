import { BrandRole } from "@prisma/client";

import {
  jsonError,
  jsonOk,
  requireBrandMember,
  requireTeamEntitlement,
  zodErrorResponse,
} from "@/lib/api";
import { inviteTeamMemberSchema } from "@/lib/validation/teamSchemas";
import {
  getTeamSeatUsage,
  inviteTeamMember,
  listTeam,
} from "@/lib/services/teamService";

export async function GET() {
  const ctx = await requireBrandMember("team:read");
  if (ctx instanceof Response) return ctx;

  const [team, usage] = await Promise.all([
    listTeam(ctx.brandId, { includeInvites: ctx.role === BrandRole.OWNER }),
    getTeamSeatUsage(ctx.brandId),
  ]);

  return jsonOk({
    ...team,
    currentMember: {
      id: ctx.memberId,
      role: ctx.role,
    },
    entitlements: ctx.entitlements,
    usage,
  });
}

export async function POST(request: Request) {
  const ctx = await requireBrandMember("team:manage");
  if (ctx instanceof Response) return ctx;

  const teamGate = requireTeamEntitlement(ctx);
  if (teamGate) return teamGate;
  if (!ctx.entitlements) return jsonError("Subscription required.", 403);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON body.", 400);
  }

  const parsed = inviteTeamMemberSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);

  const result = await inviteTeamMember({
    brandId: ctx.brandId,
    actorMemberId: ctx.memberId,
    entitlements: ctx.entitlements,
    email: parsed.data.email,
    role: parsed.data.role,
  });

  if (!result.ok) {
    if (result.reason === "SEAT_LIMIT") {
      return jsonError("Team seat limit reached.", 403, {
        code: "SEAT_LIMIT",
        limit: result.limit,
        usedSeats: result.usedSeats,
      });
    }
    if (result.reason === "PENDING_INVITE_EXISTS") {
      return jsonError("An invite is already pending for that email.", 409);
    }
    if (result.reason === "ALREADY_MEMBER") {
      return jsonError("That user is already a team member.", 409);
    }
    return jsonError("That email belongs to a non-brand account.", 409);
  }

  return jsonOk(result, { status: 201 });
}
