import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({
  verifyToken: "verify-token",
  appSecret: "app-secret",
  signatureValid: true,
  midsSeen: new Set<string>(),
  events: [
    {
      recipientIgUserId: "ig_brand",
      senderIgsid: "igsid_creator",
      mid: "mid_1",
      text: "collab",
      postbackPayload: undefined as string | undefined,
    },
  ],
  connection: { brandId: "brand_1" } as { brandId: string } | null,
  processed: [] as unknown[],
  afterPromises: [] as Promise<unknown>[],
}));

vi.mock("next/server", () => ({
  after: (callback: () => Promise<unknown>) => {
    store.afterPromises.push(callback());
  },
}));

vi.mock("@/lib/instagram/config", () => ({
  webhookVerifyToken: () => store.verifyToken,
  appSecret: () => store.appSecret,
}));

vi.mock("@/lib/instagram/webhook", () => ({
  verifySignature: () => store.signatureValid,
  parseInboundEvents: () => store.events,
}));

vi.mock("@/lib/instagram/dedup", () => ({
  markMidSeen: (mid: string) => {
    if (store.midsSeen.has(mid)) return false;
    store.midsSeen.add(mid);
    return true;
  },
}));

vi.mock("@/lib/services/instagramConnectionService", () => ({
  getConnectionByIgUserId: async () => store.connection,
}));

vi.mock("@/lib/services/instagramConversationService", () => ({
  processInboundMessage: async (input: unknown) => {
    store.processed.push(input);
  },
}));

function postRequest(body: string = "{}"): Request {
  return new Request("http://localhost/api/webhooks/instagram", {
    method: "POST",
    headers: { "x-hub-signature-256": "sha256=test" },
    body,
  });
}

async function flushAfter() {
  await Promise.all(store.afterPromises);
}

describe("Instagram webhook route", () => {
  beforeEach(() => {
    vi.resetModules();
    store.verifyToken = "verify-token";
    store.appSecret = "app-secret";
    store.signatureValid = true;
    store.midsSeen = new Set();
    store.events = [
      {
        recipientIgUserId: "ig_brand",
        senderIgsid: "igsid_creator",
        mid: "mid_1",
        text: "collab",
        postbackPayload: undefined,
      },
    ];
    store.connection = { brandId: "brand_1" };
    store.processed = [];
    store.afterPromises = [];
  });

  it("echoes Meta webhook verification challenges", async () => {
    const { GET } = await import("@/app/api/webhooks/instagram/route");
    const res = GET(
      new Request(
        "http://localhost/api/webhooks/instagram?hub.mode=subscribe&hub.verify_token=verify-token&hub.challenge=abc123",
      ),
    );

    expect(res.status).toBe(200);
    expect(await res.text()).toBe("abc123");
  });

  it("rejects invalid verification tokens", async () => {
    const { GET } = await import("@/app/api/webhooks/instagram/route");
    const res = GET(
      new Request(
        "http://localhost/api/webhooks/instagram?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=abc123",
      ),
    );

    expect(res.status).toBe(403);
  });

  it("rejects invalid signatures when an app secret is configured", async () => {
    store.signatureValid = false;

    const { POST } = await import("@/app/api/webhooks/instagram/route");
    const res = await POST(postRequest("{}"));

    expect(res.status).toBe(403);
    expect(store.processed).toHaveLength(0);
  });

  it("dispatches inbound events to the conversation service after acknowledging Meta", async () => {
    const { POST } = await import("@/app/api/webhooks/instagram/route");
    const res = await POST(postRequest("{}"));
    await flushAfter();

    expect(res.status).toBe(200);
    expect(await res.text()).toBe("EVENT_RECEIVED");
    expect(store.processed).toEqual([
      {
        brandId: "brand_1",
        instagramScopedUserId: "igsid_creator",
        text: "collab",
        postbackPayload: undefined,
      },
    ]);
  });

  it("deduplicates repeated message ids", async () => {
    const { POST } = await import("@/app/api/webhooks/instagram/route");
    await POST(postRequest("{}"));
    await POST(postRequest("{}"));
    await flushAfter();

    expect(store.processed).toHaveLength(1);
  });

  it("ignores events with no matching Instagram connection", async () => {
    store.connection = null;

    const { POST } = await import("@/app/api/webhooks/instagram/route");
    const res = await POST(postRequest("{}"));
    await flushAfter();

    expect(res.status).toBe(200);
    expect(store.processed).toHaveLength(0);
  });

  it("rejects malformed JSON", async () => {
    const { POST } = await import("@/app/api/webhooks/instagram/route");
    const res = await POST(postRequest("{bad-json"));

    expect(res.status).toBe(400);
  });
});
