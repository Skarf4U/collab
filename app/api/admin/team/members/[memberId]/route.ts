import {
  jsonError,
  jsonOk,
  requireBrandMember,
  requireTeamEntitlement,
  zodErrorResponse,
} from "@/lib/api";
import { removeMember, updateMemberRole } from "@/lib/services/teamService";
import { updateTeamMemberRoleSchema } from "@/lib/validation/teamSchemas";

export async function PATCH(
  request: Request,
  ctx: RouteContext<"/api/admin/team/members/[memberId]">,
) {
  const admin = await requireBrandMember("team:manage");
  if (admin instanceof Response) return admin;

  const teamGate = requireTeamEntitlement(admin);
  if (teamGate) return teamGate;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON body.", 400);
  }

  const parsed = updateTeamMemberRoleSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);

  const { memberId } = await ctx.params;
  const result = await updateMemberRole({
    brandId: admin.brandId,
    actorMemberId: admin.memberId,
    memberId,
    role: parsed.data.role,
  });

  if ("error" in result) {
    if (result.error === "LAST_OWNER") {
      return jsonError("A team must have at least one Owner.", 400, {
        code: "LAST_OWNER",
      });
    }
    return jsonError("Member not found.", 404);
  }

  return jsonOk({ member: result.member });
}

export async function DELETE(
  _request: Request,
  ctx: RouteContext<"/api/admin/team/members/[memberId]">,
) {
  const admin = await requireBrandMember("team:manage");
  if (admin instanceof Response) return admin;

  const teamGate = requireTeamEntitlement(admin);
  if (teamGate) return teamGate;

  const { memberId } = await ctx.params;
  const result = await removeMember({
    brandId: admin.brandId,
    actorMemberId: admin.memberId,
    memberId,
  });

  if ("error" in result) {
    if (result.error === "LAST_OWNER") {
      return jsonError("A team must have at least one Owner.", 400, {
        code: "LAST_OWNER",
      });
    }
    if (result.error === "CANNOT_REMOVE_SELF") {
      return jsonError("You cannot remove yourself.", 400, {
        code: "CANNOT_REMOVE_SELF",
      });
    }
    return jsonError("Member not found.", 404);
  }

  return jsonOk({ ok: true });
}
