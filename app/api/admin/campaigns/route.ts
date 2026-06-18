import {
  jsonError,
  jsonOk,
  requireBrandMember,
  zodErrorResponse,
} from "@/lib/api";
import { createCampaignSchema } from "@/lib/validation/campaignSchemas";
import {
  createCampaign,
  listCampaigns,
} from "@/lib/services/adminCampaignService";

export async function GET() {
  const ctx = await requireBrandMember("proposal:read");
  if (ctx instanceof Response) return ctx;

  const campaigns = await listCampaigns(ctx.brandId);
  return jsonOk({ campaigns });
}

export async function POST(request: Request) {
  const ctx = await requireBrandMember("campaign:manage");
  if (ctx instanceof Response) return ctx;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON body.", 400);
  }

  const parsed = createCampaignSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);

  const result = await createCampaign(ctx.brandId, parsed.data);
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
    return jsonError("A campaign with that slug already exists.", 409);
  }

  return jsonOk({ campaign: result.campaign }, { status: 201 });
}
