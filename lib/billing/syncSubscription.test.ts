import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PlanId, SubscriptionStatus } from "@prisma/client";
import type Stripe from "stripe";

const store = vi.hoisted(() => ({
  upsertArgs: [] as Array<Record<string, unknown>>,
  brandUpdateArgs: [] as Array<Record<string, unknown>>,
  brandByCustomer: null as { id: string } | null,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    brand: {
      findUnique: async () => store.brandByCustomer,
    },
    $transaction: async (
      fn: (tx: {
        brand: { update: (args: Record<string, unknown>) => Promise<void> };
        brandSubscription: {
          upsert: (args: Record<string, unknown>) => Promise<void>;
        };
      }) => Promise<void>,
    ) =>
      fn({
        brand: {
          update: async (args) => {
            store.brandUpdateArgs.push(args);
          },
        },
        brandSubscription: {
          upsert: async (args) => {
            store.upsertArgs.push(args);
          },
        },
      }),
  },
}));

vi.mock("@/lib/billing/stripePrices", () => ({
  planIdFromStripePriceId: (priceId: string) =>
    priceId === "price_team_456" ? "team" : null,
}));

function buildSubscription(
  overrides: Partial<Stripe.Subscription> = {},
): Stripe.Subscription {
  return {
    id: "sub_123",
    status: "active",
    customer: "cus_123",
    cancel_at_period_end: false,
    canceled_at: null,
    trial_end: null,
    metadata: { brandId: "brand_1", planId: "team" },
    items: {
      data: [
        {
          price: { id: "price_team_456" },
          current_period_start: 1_700_000_000,
          current_period_end: 1_702_592_000,
        },
      ],
    },
    ...overrides,
  } as unknown as Stripe.Subscription;
}

describe("syncSubscriptionFromStripe", () => {
  beforeEach(() => {
    store.upsertArgs = [];
    store.brandUpdateArgs = [];
    store.brandByCustomer = null;
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("upserts a normalized subscription from a fixture", async () => {
    const { syncSubscriptionFromStripe } = await import(
      "@/lib/billing/syncSubscription"
    );
    const result = await syncSubscriptionFromStripe(buildSubscription());

    expect(result).toEqual({ ok: true, brandId: "brand_1" });
    expect(store.upsertArgs).toHaveLength(1);

    const args = store.upsertArgs[0] as {
      where: { stripeSubscriptionId: string };
      create: Record<string, unknown>;
      update: Record<string, unknown>;
    };
    expect(args.where).toEqual({ stripeSubscriptionId: "sub_123" });
    expect(args.create.brandId).toBe("brand_1");
    expect(args.create.planId).toBe(PlanId.TEAM);
    expect(args.create.status).toBe(SubscriptionStatus.ACTIVE);
    expect(args.create.stripePriceId).toBe("price_team_456");
    expect((args.create.currentPeriodStart as Date).toISOString()).toBe(
      new Date(1_700_000_000 * 1000).toISOString(),
    );
    expect((args.create.currentPeriodEnd as Date).toISOString()).toBe(
      new Date(1_702_592_000 * 1000).toISOString(),
    );
  });

  it("is idempotent: replaying the same event upserts by the same key", async () => {
    const { syncSubscriptionFromStripe } = await import(
      "@/lib/billing/syncSubscription"
    );
    await syncSubscriptionFromStripe(buildSubscription());
    await syncSubscriptionFromStripe(buildSubscription());

    expect(store.upsertArgs).toHaveLength(2);
    const [first, second] = store.upsertArgs as Array<{
      where: { stripeSubscriptionId: string };
    }>;
    expect(first.where).toEqual(second.where);
  });

  it("falls back to customer lookup when metadata lacks brandId", async () => {
    store.brandByCustomer = { id: "brand_from_customer" };
    const { syncSubscriptionFromStripe } = await import(
      "@/lib/billing/syncSubscription"
    );
    const result = await syncSubscriptionFromStripe(
      buildSubscription({ metadata: {} }),
    );
    expect(result).toEqual({ ok: true, brandId: "brand_from_customer" });
  });

  it("returns NO_BRAND when neither metadata nor customer resolve", async () => {
    const { syncSubscriptionFromStripe } = await import(
      "@/lib/billing/syncSubscription"
    );
    const result = await syncSubscriptionFromStripe(
      buildSubscription({ metadata: {}, customer: "cus_unknown" }),
    );
    expect(result).toEqual({ ok: false, reason: "NO_BRAND" });
  });
});
