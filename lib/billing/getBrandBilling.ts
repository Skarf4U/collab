import { SubscriptionStatus, type BrandSubscription } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import {
  getPlanEntitlements,
  type PlanEntitlements,
  type PlanId,
} from "@/lib/marketing/plans";
import { prismaPlanIdToApp } from "@/lib/billing/mapStripe";
import {
  currentUsagePeriod,
  getProposalsUsedThisPeriod,
} from "@/lib/billing/usage";

/**
 * Statuses that grant working access in v1. PAST_DUE is intentionally allowed
 * (banner only, open question #1) so we never strand creators mid-flow during a
 * brand payment hiccup.
 */
const ACTIVE_STATUSES: SubscriptionStatus[] = [
  SubscriptionStatus.TRIALING,
  SubscriptionStatus.ACTIVE,
  SubscriptionStatus.PAST_DUE,
];

export type BillingAccess =
  | {
      ok: true;
      planId: PlanId;
      status: SubscriptionStatus;
      entitlements: PlanEntitlements;
    }
  | { ok: false; reason: "NO_SUBSCRIPTION" | "INACTIVE" };

/**
 * Authoritative access check for a brand based on the webhook-synced
 * subscription row. Reads from the DB cache only (never trusts the client).
 */
export async function getBrandBillingAccess(
  brandId: string,
): Promise<BillingAccess> {
  const subscription = await prisma.brandSubscription.findUnique({
    where: { brandId },
  });
  if (!subscription) return { ok: false, reason: "NO_SUBSCRIPTION" };

  if (!ACTIVE_STATUSES.includes(subscription.status)) {
    return { ok: false, reason: "INACTIVE" };
  }

  const planId = prismaPlanIdToApp(subscription.planId);
  return {
    ok: true,
    planId,
    status: subscription.status,
    entitlements: getPlanEntitlements(planId),
  };
}

export type BrandBillingSummary = {
  subscription: BrandSubscription | null;
  planId: PlanId | null;
  entitlements: PlanEntitlements | null;
  usage: {
    proposalsCreated: number;
    proposalsLimit: number | null;
    periodEnd: Date;
  };
};

/**
 * Loads everything the billing UI / status route needs in one shot:
 * the subscription row, derived entitlements, and current-period usage.
 */
export async function getBrandBilling(
  brandId: string,
): Promise<BrandBillingSummary> {
  const [subscription, proposalsCreated] = await Promise.all([
    prisma.brandSubscription.findUnique({ where: { brandId } }),
    getProposalsUsedThisPeriod(brandId),
  ]);

  const planId = subscription
    ? prismaPlanIdToApp(subscription.planId)
    : null;
  const entitlements = planId ? getPlanEntitlements(planId) : null;
  const { periodEnd } = currentUsagePeriod();

  return {
    subscription,
    planId,
    entitlements,
    usage: {
      proposalsCreated,
      proposalsLimit: entitlements ? entitlements.proposalsPerMonth : null,
      periodEnd,
    },
  };
}
