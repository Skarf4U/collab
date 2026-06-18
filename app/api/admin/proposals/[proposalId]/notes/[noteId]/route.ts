import {
  jsonError,
  jsonOk,
  requireBrandMember,
  requireTeamEntitlement,
} from "@/lib/api";
import { deleteProposalNote } from "@/lib/services/adminProposalService";

export async function DELETE(
  _request: Request,
  ctx: RouteContext<"/api/admin/proposals/[proposalId]/notes/[noteId]">,
) {
  const admin = await requireBrandMember("proposal:write");
  if (admin instanceof Response) return admin;

  const teamGate = requireTeamEntitlement(admin);
  if (teamGate) return teamGate;

  const { proposalId, noteId } = await ctx.params;
  const result = await deleteProposalNote({
    brandId: admin.brandId,
    proposalId,
    noteId,
    actorMemberId: admin.memberId,
    actorRole: admin.role,
  });

  if ("error" in result) {
    if (result.error === "FORBIDDEN") return jsonError("Forbidden", 403);
    return jsonError("Note not found.", 404);
  }

  return jsonOk({ ok: true });
}
