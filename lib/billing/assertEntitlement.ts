import { prisma } from "@/lib/prisma";
import { getPlanEntitlements, type PlanId } from "@/lib/marketing/plans";
import { billingEnforcementEnabled } from "@/lib/billing/entitlements";
import { getBrandBillingAccess } from "@/lib/billing/getBrandBilling";
import { getProposalsUsedThisPeriod } from "@/lib/billing/usage";

export type ProposalGate =
  | { ok: true }
  | {
      ok: false;
      reason: "NO_SUBSCRIPTION" | "LIMIT_REACHED";
      limit: number;
      used: number;
    };

/**
 * Whether the brand may create another proposal this period. No-ops to `ok`
 * when enforcement is disabled. Team (fair-use, null limit) is never hard
 * capped. Pro is blocked once `proposalsPerMonth` is reached.
 */
export async function assertCanCreateProposal(
  brandId: string,
): Promise<ProposalGate> {
  if (!billingEnforcementEnabled()) return { ok: true };

  const access = await getBrandBillingAccess(brandId);
  if (!access.ok) {
    return { ok: false, reason: "NO_SUBSCRIPTION", limit: 0, used: 0 };
  }

  const limit = access.entitlements.proposalsPerMonth;
  if (limit === null) return { ok: true };

  const used = await getProposalsUsedThisPeriod(brandId);
  if (used >= limit) {
    return { ok: false, reason: "LIMIT_REACHED", limit, used };
  }
  return { ok: true };
}

export type CampaignActivationPolicy = {
  planId: PlanId | null;
  /** Effective concurrent active-campaign limit for this brand. */
  limit: number;
  /** Whether billing gates are enforced. */
  enforced: boolean;
  /** Whether an active (working) subscription is present. */
  hasAccess: boolean;
};

/**
 * Resolves the effective active-campaign limit for a brand. Falls back to Pro
 * limits when there is no active subscription so behavior is unchanged for dev
 * brands and when enforcement is off.
 */
export async function getCampaignActivationPolicy(
  brandId: string,
): Promise<CampaignActivationPolicy> {
  const enforced = billingEnforcementEnabled();
  const access = await getBrandBillingAccess(brandId);
  if (access.ok) {
    return {
      planId: access.planId,
      limit: access.entitlements.activeCampaigns,
      enforced,
      hasAccess: true,
    };
  }
  return {
    planId: null,
    limit: getPlanEntitlements("pro").activeCampaigns,
    enforced,
    hasAccess: false,
  };
}

export type CampaignGate =
  | { ok: true; limit: number }
  | {
      ok: false;
      reason: "NO_SUBSCRIPTION" | "ACTIVE_CAMPAIGN_LIMIT";
      limit: number;
      active: number;
    };

/**
 * Whether the brand may have another concurrently-active campaign. Plans with a
 * single active slot (Pro) never block here — the caller replaces the active
 * campaign (deactivate-others). Multi-slot plans (Team) block once full.
 */
export async function assertCanActivateCampaign(
  brandId: string,
  opts: { excludeCampaignId?: string } = {},
): Promise<CampaignGate> {
  const policy = await getCampaignActivationPolicy(brandId);

  if (policy.enforced && !policy.hasAccess) {
    return { ok: false, reason: "NO_SUBSCRIPTION", limit: policy.limit, active: 0 };
  }

  if (policy.limit <= 1) return { ok: true, limit: policy.limit };

  const active = await prisma.campaign.count({
    where: {
      brandId,
      isActive: true,
      ...(opts.excludeCampaignId ? { id: { not: opts.excludeCampaignId } } : {}),
    },
  });

  if (active >= policy.limit) {
    return {
      ok: false,
      reason: "ACTIVE_CAMPAIGN_LIMIT",
      limit: policy.limit,
      active,
    };
  }
  return { ok: true, limit: policy.limit };
}
