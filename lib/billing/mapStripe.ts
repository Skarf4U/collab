import type Stripe from "stripe";
import { PlanId as PrismaPlanId, SubscriptionStatus } from "@prisma/client";

import type { PlanId } from "@/lib/marketing/plans";

/** Stripe subscription status -> our persisted SubscriptionStatus enum. */
export function mapStripeStatus(
  status: Stripe.Subscription.Status,
): SubscriptionStatus {
  switch (status) {
    case "trialing":
      return SubscriptionStatus.TRIALING;
    case "active":
      return SubscriptionStatus.ACTIVE;
    case "past_due":
      return SubscriptionStatus.PAST_DUE;
    case "canceled":
      return SubscriptionStatus.CANCELED;
    case "incomplete":
      return SubscriptionStatus.INCOMPLETE;
    case "incomplete_expired":
      return SubscriptionStatus.INCOMPLETE_EXPIRED;
    case "unpaid":
      return SubscriptionStatus.UNPAID;
    case "paused":
      // No dedicated state in v1; treat a paused subscription as unpaid so the
      // brand is gated until they resolve billing.
      return SubscriptionStatus.UNPAID;
    default:
      return SubscriptionStatus.INCOMPLETE;
  }
}

/** App plan id ("pro" | "team") -> Prisma PlanId enum (PRO | TEAM). */
export function appPlanIdToPrisma(planId: PlanId): PrismaPlanId {
  return planId === "pro" ? PrismaPlanId.PRO : PrismaPlanId.TEAM;
}

/** Prisma PlanId enum (PRO | TEAM) -> app plan id ("pro" | "team"). */
export function prismaPlanIdToApp(planId: PrismaPlanId): PlanId {
  return planId === PrismaPlanId.PRO ? "pro" : "team";
}
