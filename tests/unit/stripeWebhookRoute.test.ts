import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({
  processed: new Set<string>(),
  syncCalls: 0,
  eventType: "customer.subscription.updated",
}));

vi.mock("@/lib/billing/stripe", () => ({
  getStripe: () => ({
    webhooks: {
      constructEvent: () => ({
        id: "evt_1",
        type: store.eventType,
        data: { object: { id: "sub_1" } },
      }),
    },
    subscriptions: { retrieve: async () => ({ id: "sub_1" }) },
  }),
  webhookSecret: () => "whsec_test",
}));

vi.mock("@/lib/billing/syncSubscription", () => ({
  syncSubscriptionFromStripe: async () => {
    store.syncCalls += 1;
    return { ok: true, brandId: "brand_1" };
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    stripeWebhookEvent: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        store.processed.has(where.id) ? { id: where.id } : null,
      create: async ({ data }: { data: { id: string } }) => {
        store.processed.add(data.id);
      },
    },
  },
}));

function webhookRequest(): Request {
  return new Request("http://localhost/api/webhooks/stripe", {
    method: "POST",
    headers: { "stripe-signature": "t=1,v1=test" },
    body: "{}",
  });
}

describe("POST /api/webhooks/stripe", () => {
  beforeEach(() => {
    store.processed = new Set();
    store.syncCalls = 0;
    store.eventType = "customer.subscription.updated";
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("processes a new event and records it", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const res = await POST(webhookRequest());
    const body = (await res.json()) as { received?: boolean };

    expect(res.status).toBe(200);
    expect(body.received).toBe(true);
    expect(store.syncCalls).toBe(1);
    expect(store.processed.has("evt_1")).toBe(true);
  });

  it("short-circuits a duplicate event without re-processing", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    await POST(webhookRequest());
    const res = await POST(webhookRequest());
    const body = (await res.json()) as { duplicate?: boolean };

    expect(res.status).toBe(200);
    expect(body.duplicate).toBe(true);
    expect(store.syncCalls).toBe(1);
  });

  it("rejects a request without a signature header", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const res = await POST(
      new Request("http://localhost/api/webhooks/stripe", {
        method: "POST",
        body: "{}",
      }),
    );
    expect(res.status).toBe(400);
    expect(store.syncCalls).toBe(0);
  });
});
