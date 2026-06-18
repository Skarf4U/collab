import {
  jsonError,
  jsonOk,
  requireBrandMember,
  requireTeamEntitlement,
  zodErrorResponse,
} from "@/lib/api";
import { applyBulkProposalAction } from "@/lib/services/adminProposalService";
import { bulkProposalActionSchema } from "@/lib/validation/proposalSchemas";

export async function POST(request: Request) {
  const admin = await requireBrandMember("proposal:write");
  if (admin instanceof Response) return admin;

  const teamGate = requireTeamEntitlement(admin, "bulkActions");
  if (teamGate) return teamGate;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON body.", 400);
  }

  const parsed = bulkProposalActionSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);

  const result = await applyBulkProposalAction({
    brandId: admin.brandId,
    actorMemberId: admin.memberId,
    bulk: parsed.data,
  });
  if ("error" in result) {
    return jsonError("One or more proposals were not found.", 404);
  }

  return jsonOk({ proposals: result.proposals });
}
