import type { PlanId } from "@/lib/marketing/plans";

/**
 * Server-side map from app plan id to the configured Stripe Price id. Values
 * come from env (created via `npm run stripe:seed`); never commit price ids.
 */
export const STRIPE_PRICE_BY_PLAN: Record<PlanId, string | undefined> = {
  pro: process.env.STRIPE_PRICE_PRO_MONTHLY,
  team: process.env.STRIPE_PRICE_TEAM_MONTHLY,
};

/** Returns the configured price id for a plan, throwing if it is missing. */
export function requireStripePriceId(planId: PlanId): string {
  const priceId = STRIPE_PRICE_BY_PLAN[planId];
  if (!priceId) {
    throw new Error(
      `Stripe price for plan "${planId}" is not configured. Set STRIPE_PRICE_${planId.toUpperCase()}_MONTHLY.`,
    );
  }
  return priceId;
}

/** Reverse lookup: which app plan a Stripe price id belongs to, or null. */
export function planIdFromStripePriceId(priceId: string): PlanId | null {
  for (const [plan, configured] of Object.entries(STRIPE_PRICE_BY_PLAN) as [
    PlanId,
    string | undefined,
  ][]) {
    if (configured && configured === priceId) return plan;
  }
  return null;
}
