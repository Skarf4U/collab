import {
  jsonError,
  jsonOk,
  requireBrandMember,
  requireTeamEntitlement,
  zodErrorResponse,
} from "@/lib/api";
import { addProposalNote } from "@/lib/services/adminProposalService";
import { proposalNoteSchema } from "@/lib/validation/proposalSchemas";

export async function POST(
  request: Request,
  ctx: RouteContext<"/api/admin/proposals/[proposalId]/notes">,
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

  const parsed = proposalNoteSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);

  const { proposalId } = await ctx.params;
  const result = await addProposalNote({
    brandId: admin.brandId,
    proposalId,
    actorMemberId: admin.memberId,
    body: parsed.data.body,
  });
  if ("error" in result) return jsonError("Proposal not found.", 404);

  return jsonOk({ proposal: result.proposal }, { status: 201 });
}
