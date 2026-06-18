import {
  jsonError,
  jsonOk,
  requireBrandMember,
  requireTeamEntitlement,
  zodErrorResponse,
} from "@/lib/api";
import { assignProposal } from "@/lib/services/adminProposalService";
import { assignmentSchema } from "@/lib/validation/proposalSchemas";

export async function PATCH(
  request: Request,
  ctx: RouteContext<"/api/admin/proposals/[proposalId]/assignment">,
) {
  const admin = await requireBrandMember("proposal:write");
  if (admin instanceof Response) return admin;

  const teamGate = requireTeamEntitlement(admin);
  if (teamGate) return teamGate;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON body.", 400);
  }

  const parsed = assignmentSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);

  const { proposalId } = await ctx.params;
  const result = await assignProposal({
    brandId: admin.brandId,
    proposalId,
    actorMemberId: admin.memberId,
    assignedToMemberId: parsed.data.assignedToMemberId,
  });

  if ("error" in result) {
    if (result.error === "INVALID_ASSIGNEE") {
      return jsonError("Assignee is not an active member of this team.", 400);
    }
    return jsonError("Proposal not found.", 404);
  }

  return jsonOk({ proposal: result.proposal });
}
