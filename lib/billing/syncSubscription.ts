import type Stripe from "stripe";

import { prisma } from "@/lib/prisma";
import type { PlanId } from "@/lib/marketing/plans";
import { appPlanIdToPrisma, mapStripeStatus } from "@/lib/billing/mapStripe";
import { planIdFromStripePriceId } from "@/lib/billing/stripePrices";

function toDate(seconds: number | null | undefined): Date | null {
  return typeof seconds === "number" ? new Date(seconds * 1000) : null;
}

function customerIdOf(subscription: Stripe.Subscription): string | null {
  const { customer } = subscription;
  if (typeof customer === "string") return customer;
  return customer?.id ?? null;
}

/**
 * Resolve the owning brand id for a Stripe subscription. Prefers the
 * `brandId` we stamp onto subscription metadata at checkout; falls back to a
 * lookup by the customer id we persisted on the Brand.
 */
async function resolveBrandId(
  subscription: Stripe.Subscription,
): Promise<string | null> {
  const metaBrandId = subscription.metadata?.brandId;
  if (metaBrandId) return metaBrandId;

  const customerId = customerIdOf(subscription);
  if (!customerId) return null;

  const brand = await prisma.brand.findUnique({
    where: { stripeCustomerId: customerId },
    select: { id: true },
  });
  return brand?.id ?? null;
}

/** Pick the primary subscription item (single-price subscriptions in v1). */
function primaryItem(
  subscription: Stripe.Subscription,
): Stripe.SubscriptionItem | undefined {
  return subscription.items.data[0];
}

function resolvePlanId(
  subscription: Stripe.Subscription,
  priceId: string | undefined,
): PlanId | null {
  if (priceId) {
    const fromPrice = planIdFromStripePriceId(priceId);
    if (fromPrice) return fromPrice;
  }
  const metaPlan = subscription.metadata?.planId;
  if (metaPlan === "pro" || metaPlan === "team") return metaPlan;
  return null;
}

export type SyncResult =
  | { ok: true; brandId: string }
  | { ok: false; reason: "NO_BRAND" | "NO_PLAN" | "NO_PERIOD" };

/**
 * Upsert the BrandSubscription row from a Stripe subscription object. Idempotent
 * by `stripeSubscriptionId`; also backfills `Brand.stripeCustomerId` so future
 * events resolve even without metadata.
 */
export async function syncSubscriptionFromStripe(
  subscription: Stripe.Subscription,
): Promise<SyncResult> {
  const brandId = await resolveBrandId(subscription);
  if (!brandId) return { ok: false, reason: "NO_BRAND" };

  const item = primaryItem(subscription);
  const priceId = item?.price?.id;
  const planId = resolvePlanId(subscription, priceId);
  if (!planId || !priceId) return { ok: false, reason: "NO_PLAN" };

  const periodStart = toDate(item?.current_period_start);
  const periodEnd = toDate(item?.current_period_end);
  if (!periodStart || !periodEnd) return { ok: false, reason: "NO_PERIOD" };

  const status = mapStripeStatus(subscription.status);
  const prismaPlanId = appPlanIdToPrisma(planId);
  const customerId = customerIdOf(subscription);

  const data = {
    planId: prismaPlanId,
    status,
    stripePriceId: priceId,
    trialEndsAt: toDate(subscription.trial_end),
    currentPeriodStart: periodStart,
    currentPeriodEnd: periodEnd,
    cancelAtPeriodEnd: subscription.cancel_at_period_end,
    canceledAt: toDate(subscription.canceled_at),
  };

  await prisma.$transaction(async (tx) => {
    if (customerId) {
      await tx.brand.update({
        where: { id: brandId },
        data: { stripeCustomerId: customerId },
      });
    }
    await tx.brandSubscription.upsert({
      where: { stripeSubscriptionId: subscription.id },
      create: { brandId, stripeSubscriptionId: subscription.id, ...data },
      update: data,
    });
  });

  return { ok: true, brandId };
}
