import {
  jsonError,
  requireBrandMember,
  requireTeamEntitlement,
  zodErrorResponse,
} from "@/lib/api";
import { proposalsToCsv } from "@/lib/csv/exportProposals";
import { listProposalsByIdsForExport } from "@/lib/services/adminProposalService";
import { notifyBulkActionCompleted } from "@/lib/services/teamNotificationService";
import { bulkProposalExportSchema } from "@/lib/validation/proposalSchemas";

export async function POST(request: Request) {
  const admin = await requireBrandMember("proposal:export");
  if (admin instanceof Response) return admin;

  const teamGate = requireTeamEntitlement(admin, "bulkActions");
  if (teamGate) return teamGate;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON body.", 400);
  }

  const parsed = bulkProposalExportSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);

  const result = await listProposalsByIdsForExport(admin.brandId, parsed.data);
  if ("error" in result) {
    return jsonError("One or more proposals were not found.", 404);
  }

  await notifyBulkActionCompleted({
    brandId: admin.brandId,
    recipientId: admin.memberId,
    action: "export",
    count: result.proposals.length,
  });

  const csv = proposalsToCsv(result.proposals);
  const filename = `proposals-selected-${new Date().toISOString().slice(0, 10)}.csv`;

  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
