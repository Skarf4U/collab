import { jsonError, jsonOk, requireBrandMember } from "@/lib/api";
import { activateCampaign } from "@/lib/services/adminCampaignService";

export async function POST(
  _request: Request,
  ctx: RouteContext<"/api/admin/campaigns/[campaignId]/activate">,
) {
  const admin = await requireBrandMember("campaign:manage");
  if (admin instanceof Response) return admin;

  const { campaignId } = await ctx.params;
  const result = await activateCampaign(admin.brandId, campaignId);
  if ("error" in result) {
    if (result.error === "ACTIVE_CAMPAIGN_LIMIT") {
      return jsonError(
        `Your plan allows ${result.limit} active campaign${result.limit === 1 ? "" : "s"}. Deactivate one or upgrade to activate more.`,
        409,
        { code: result.error, limit: result.limit, active: result.active },
      );
    }
    if (result.error === "NO_SUBSCRIPTION") {
      return jsonError("An active subscription is required.", 402, {
        code: result.error,
      });
    }
    return jsonError("Campaign not found.", 404);
  }

  return jsonOk({ campaign: result.campaign });
}
