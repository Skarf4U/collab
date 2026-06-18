import {
  jsonError,
  jsonOk,
  requireBrandMember,
  zodErrorResponse,
} from "@/lib/api";
import { updateCampaignSchema } from "@/lib/validation/campaignSchemas";
import { updateCampaign } from "@/lib/services/adminCampaignService";

export async function PATCH(
  request: Request,
  ctx: RouteContext<"/api/admin/campaigns/[campaignId]">,
) {
  const admin = await requireBrandMember("campaign:manage");
  if (admin instanceof Response) return admin;

  const { campaignId } = await ctx.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON body.", 400);
  }

  const parsed = updateCampaignSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);

  const result = await updateCampaign(admin.brandId, campaignId, parsed.data);
  if ("error" in result) {
    if (result.error === "NOT_FOUND") {
      return jsonError("Campaign not found.", 404);
    }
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
    return jsonError("A campaign with that slug already exists.", 409);
  }

  return jsonOk({ campaign: result.campaign });
}
