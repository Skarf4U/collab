import { jsonError, jsonOk, requireBrandMember } from "@/lib/api";
import { buildEmailIntent } from "@/lib/services/adminProposalService";

export async function POST(
  _request: Request,
  ctx: RouteContext<"/api/admin/proposals/[proposalId]/email">,
) {
  const admin = await requireBrandMember("proposal:write");
  if (admin instanceof Response) return admin;

  const { proposalId } = await ctx.params;
  const result = await buildEmailIntent(
    admin.brandId,
    proposalId,
    admin.memberId,
  );
  if ("error" in result) return jsonError("Proposal not found.", 404);

  return jsonOk({ mailto: result.mailto, creatorEmail: result.creatorEmail });
}
