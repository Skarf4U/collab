import { jsonOk, requireBrandMember } from "@/lib/api";
import { getBrandBilling } from "@/lib/billing/getBrandBilling";

export const runtime = "nodejs";

export async function GET() {
  const ctx = await requireBrandMember("team:read");
  if (ctx instanceof Response) return ctx;

  const billing = await getBrandBilling(ctx.brandId);
  const sub = billing.subscription;

  return jsonOk({
    planId: billing.planId,
    status: sub?.status ?? null,
    trialEndsAt: sub?.trialEndsAt?.toISOString() ?? null,
    currentPeriodEnd: sub?.currentPeriodEnd?.toISOString() ?? null,
    cancelAtPeriodEnd: sub?.cancelAtPeriodEnd ?? false,
    entitlements: billing.entitlements,
    usage: {
      proposalsCreated: billing.usage.proposalsCreated,
      proposalsLimit: billing.usage.proposalsLimit,
      periodEnd: billing.usage.periodEnd.toISOString(),
    },
  });
}
