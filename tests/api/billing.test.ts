import { beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";

const store = vi.hoisted(() => ({
  ctx: {
    userId: "user_1",
    brandId: "brand_1",
    email: "admin@example.com",
    memberId: "member_1",
    role: "OWNER",
    planId: null,
    entitlements: null,
  } as unknown,
  brand: {
    id: "brand_1",
    companyName: "Example Studio",
    stripeCustomerId: null as string | null,
  },
  rateLimit: { ok: true, retryAfterSeconds: 0 },
  checkoutArgs: null as unknown,
  portalArgs: null as unknown,
  customerArgs: null as unknown,
  billingSummary: null as unknown,
}));

vi.mock("@/lib/api", () => ({
  jsonOk: <T>(data: T, init?: ResponseInit) => Response.json(data, init),
  jsonError: (message: string, status: number, extra?: Record<string, unknown>) =>
    Response.json({ error: message, ...extra }, { status }),
  zodErrorResponse: (error: ZodError) =>
    Response.json({ error: "Validation failed", issues: error.issues }, { status: 400 }),
  requireBrandMember: async () => store.ctx,
}));

vi.mock("@/lib/rateLimit", () => ({
  rateLimit: () => store.rateLimit,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    brand: {
      findUnique: async () => store.brand,
      update: async ({ data }: { data: { stripeCustomerId?: string | null } }) => {
        store.brand = { ...store.brand, ...data };
        return store.brand;
      },
    },
  },
}));

vi.mock("@/lib/billing/stripe", () => ({
  appBaseUrl: () => "http://app.test",
  getStripe: () => ({
    checkout: {
      sessions: {
        create: async (args: unknown) => {
          store.checkoutArgs = args;
          return { url: "https://checkout.stripe.test/session" };
        },
      },
    },
    billingPortal: {
      sessions: {
        create: async (args: unknown) => {
          store.portalArgs = args;
          return { url: "https://billing.stripe.test/session" };
        },
      },
    },
  }),
}));

vi.mock("@/lib/billing/customer", () => ({
  getOrCreateStripeCustomer: async (...args: unknown[]) => {
    store.customerArgs = args;
    return "cus_test";
  },
}));

vi.mock("@/lib/billing/stripePrices", () => ({
  requireStripePriceId: (planId: "pro" | "team") =>
    planId === "pro" ? "price_pro_test" : "price_team_test",
}));

vi.mock("@/lib/billing/getBrandBilling", () => ({
  getBrandBilling: async () => store.billingSummary,
}));

function checkoutRequest(body: unknown): Request {
  return new Request("http://localhost/api/billing/checkout", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

describe("billing API routes", () => {
  beforeEach(() => {
    vi.resetModules();
    store.ctx = {
      userId: "user_1",
      brandId: "brand_1",
      email: "admin@example.com",
      memberId: "member_1",
      role: "OWNER",
      planId: null,
      entitlements: null,
    };
    store.brand = {
      id: "brand_1",
      companyName: "Example Studio",
      stripeCustomerId: null,
    };
    store.rateLimit = { ok: true, retryAfterSeconds: 0 };
    store.checkoutArgs = null;
    store.portalArgs = null;
    store.customerArgs = null;
    store.billingSummary = {
      planId: "pro",
      subscription: {
        status: "TRIALING",
        trialEndsAt: new Date("2026-07-01T00:00:00.000Z"),
        currentPeriodEnd: new Date("2026-07-15T00:00:00.000Z"),
        cancelAtPeriodEnd: false,
      },
      entitlements: {
        seats: 1,
        activeCampaigns: 1,
        proposalsPerMonth: 75,
        teamCollaboration: false,
        bulkActions: false,
      },
      usage: {
        proposalsCreated: 12,
        proposalsLimit: 75,
        periodEnd: new Date("2026-07-01T00:00:00.000Z"),
      },
    };
  });

  it("creates a subscription Checkout Session with brand and plan metadata", async () => {
    const { POST } = await import("@/app/api/billing/checkout/route");
    const res = await POST(checkoutRequest({ planId: "team" }));
    const body = (await res.json()) as { url: string };

    expect(res.status).toBe(200);
    expect(body.url).toBe("https://checkout.stripe.test/session");
    expect(store.customerArgs).toEqual([store.brand, "admin@example.com"]);
    expect(store.checkoutArgs).toMatchObject({
      mode: "subscription",
      customer: "cus_test",
      line_items: [{ price: "price_team_test", quantity: 1 }],
      subscription_data: {
        trial_period_days: 14,
        metadata: { brandId: "brand_1", planId: "team" },
      },
      metadata: { brandId: "brand_1", planId: "team" },
      allow_promotion_codes: true,
      success_url: "http://app.test/admin/settings/billing?checkout=success",
      cancel_url: "http://app.test/pricing?checkout=canceled",
    });
  });

  it("validates checkout plan ids", async () => {
    const { POST } = await import("@/app/api/billing/checkout/route");
    const res = await POST(checkoutRequest({ planId: "enterprise" }));
    expect(res.status).toBe(400);
    expect(store.checkoutArgs).toBeNull();
  });

  it("serializes billing status for the authenticated brand", async () => {
    const { GET } = await import("@/app/api/billing/status/route");
    const res = await GET();
    const body = (await res.json()) as {
      planId: string;
      status: string;
      usage: { proposalsCreated: number; proposalsLimit: number };
    };

    expect(res.status).toBe(200);
    expect(body.planId).toBe("pro");
    expect(body.status).toBe("TRIALING");
    expect(body.usage).toMatchObject({
      proposalsCreated: 12,
      proposalsLimit: 75,
    });
  });

  it("creates a Customer Portal session for brands with Stripe customers", async () => {
    store.brand = {
      id: "brand_1",
      companyName: "Example Studio",
      stripeCustomerId: "cus_existing",
    };

    const { POST } = await import("@/app/api/billing/portal/route");
    const res = await POST();
    const body = (await res.json()) as { url: string };

    expect(res.status).toBe(200);
    expect(body.url).toBe("https://billing.stripe.test/session");
    expect(store.portalArgs).toEqual({
      customer: "cus_existing",
      return_url: "http://app.test/admin/settings/billing",
    });
  });
});
