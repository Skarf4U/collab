import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({
  processed: new Set<string>(),
  event: {
    id: "evt_fixture",
    type: "checkout.session.completed",
    data: { object: { subscription: "sub_checkout" } },
  } as { id: string; type: string; data: { object: unknown } },
  retrievedSubscriptionIds: [] as string[],
  syncedObjects: [] as unknown[],
  constructThrows: false,
  syncThrows: false,
}));

vi.mock("@/lib/billing/stripe", () => ({
  webhookSecret: () => "whsec_test",
  getStripe: () => ({
    webhooks: {
      constructEvent: () => {
        if (store.constructThrows) throw new Error("bad signature");
        return store.event;
      },
    },
    subscriptions: {
      retrieve: async (subscriptionId: string) => {
        store.retrievedSubscriptionIds.push(subscriptionId);
        return { id: subscriptionId };
      },
    },
  }),
}));

vi.mock("@/lib/billing/syncSubscription", () => ({
  syncSubscriptionFromStripe: async (subscription: unknown) => {
    if (store.syncThrows) throw new Error("sync failed");
    store.syncedObjects.push(subscription);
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

describe("Stripe webhook fixture replay", () => {
  beforeEach(() => {
    vi.resetModules();
    store.processed = new Set();
    store.event = {
      id: "evt_fixture",
      type: "checkout.session.completed",
      data: { object: { subscription: "sub_checkout" } },
    };
    store.retrievedSubscriptionIds = [];
    store.syncedObjects = [];
    store.constructThrows = false;
    store.syncThrows = false;
  });

  it("syncs checkout.session.completed by retrieving the subscription", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const res = await POST(webhookRequest());

    expect(res.status).toBe(200);
    expect(store.retrievedSubscriptionIds).toEqual(["sub_checkout"]);
    expect(store.syncedObjects).toEqual([{ id: "sub_checkout" }]);
    expect(store.processed.has("evt_fixture")).toBe(true);
  });

  it("syncs invoice events through parent subscription details", async () => {
    store.event = {
      id: "evt_invoice",
      type: "invoice.paid",
      data: {
        object: {
          parent: { subscription_details: { subscription: "sub_invoice" } },
        },
      },
    };

    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const res = await POST(webhookRequest());

    expect(res.status).toBe(200);
    expect(store.retrievedSubscriptionIds).toEqual(["sub_invoice"]);
    expect(store.syncedObjects).toEqual([{ id: "sub_invoice" }]);
    expect(store.processed.has("evt_invoice")).toBe(true);
  });

  it("rejects invalid signatures", async () => {
    store.constructThrows = true;

    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const res = await POST(webhookRequest());

    expect(res.status).toBe(400);
    expect(store.processed.size).toBe(0);
  });

  it("does not record failed processing so Stripe can retry", async () => {
    store.syncThrows = true;

    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const res = await POST(webhookRequest());

    expect(res.status).toBe(500);
    expect(store.processed.size).toBe(0);
  });
});
