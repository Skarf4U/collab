import { describe, expect, it } from "vitest";
import { PlanId, SubscriptionStatus } from "@prisma/client";

import {
  appPlanIdToPrisma,
  mapStripeStatus,
  prismaPlanIdToApp,
} from "@/lib/billing/mapStripe";

describe("mapStripeStatus", () => {
  it("maps known Stripe statuses to the app enum", () => {
    expect(mapStripeStatus("trialing")).toBe(SubscriptionStatus.TRIALING);
    expect(mapStripeStatus("active")).toBe(SubscriptionStatus.ACTIVE);
    expect(mapStripeStatus("past_due")).toBe(SubscriptionStatus.PAST_DUE);
    expect(mapStripeStatus("canceled")).toBe(SubscriptionStatus.CANCELED);
    expect(mapStripeStatus("incomplete")).toBe(SubscriptionStatus.INCOMPLETE);
    expect(mapStripeStatus("incomplete_expired")).toBe(
      SubscriptionStatus.INCOMPLETE_EXPIRED,
    );
    expect(mapStripeStatus("unpaid")).toBe(SubscriptionStatus.UNPAID);
  });

  it("treats paused as unpaid (gated) in v1", () => {
    expect(mapStripeStatus("paused")).toBe(SubscriptionStatus.UNPAID);
  });
});

describe("plan id conversion", () => {
  it("round-trips between app and Prisma plan ids", () => {
    expect(appPlanIdToPrisma("pro")).toBe(PlanId.PRO);
    expect(appPlanIdToPrisma("team")).toBe(PlanId.TEAM);
    expect(prismaPlanIdToApp(PlanId.PRO)).toBe("pro");
    expect(prismaPlanIdToApp(PlanId.TEAM)).toBe("team");
  });
});
