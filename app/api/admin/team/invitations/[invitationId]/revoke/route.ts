import {
  jsonError,
  jsonOk,
  requireBrandMember,
  requireTeamEntitlement,
} from "@/lib/api";
import { revokeInvitation } from "@/lib/services/teamService";

export async function POST(
  _request: Request,
  ctx: RouteContext<"/api/admin/team/invitations/[invitationId]/revoke">,
) {
  const admin = await requireBrandMember("team:manage");
  if (admin instanceof Response) return admin;

  const teamGate = requireTeamEntitlement(admin);
  if (teamGate) return teamGate;

  const { invitationId } = await ctx.params;
  const result = await revokeInvitation({
    brandId: admin.brandId,
    actorMemberId: admin.memberId,
    invitationId,
  });
  if ("error" in result) return jsonError("Invitation not found.", 404);

  return jsonOk({ ok: true });
}
