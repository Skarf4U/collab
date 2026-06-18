import { beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";

const store = vi.hoisted(() => ({
  submitResult: { ok: false, reason: "PROPOSAL_LIMIT_REACHED" } as unknown,
  createCampaignResult: {
    error: "ACTIVE_CAMPAIGN_LIMIT",
    limit: 3,
    active: 3,
  } as unknown,
}));

vi.mock("@/lib/api", () => ({
  jsonOk: <T>(data: T, init?: ResponseInit) => Response.json(data, init),
  jsonError: (message: string, status: number, extra?: Record<string, unknown>) =>
    Response.json({ error: message, ...extra }, { status }),
  zodErrorResponse: (error: ZodError) =>
    Response.json({ error: "Validation failed", issues: error.issues }, { status: 400 }),
  requireBrandMember: async () => ({
    userId: "user_1",
    brandId: "brand_1",
    email: "admin@example.com",
    memberId: "member_1",
    role: "OWNER",
  }),
}));

vi.mock("@/lib/rateLimit", () => ({
  clientIpFromRequest: () => "127.0.0.1",
  rateLimit: () => ({ ok: true }),
}));

vi.mock("@/lib/services/proposalService", () => ({
  submitProposal: async () => store.submitResult,
}));

vi.mock("@/lib/services/adminCampaignService", () => ({
  createCampaign: async () => store.createCampaignResult,
  listCampaigns: async () => [],
}));

function jsonRequest(url: string, body: unknown): Request {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("entitlement gate route responses", () => {
  beforeEach(() => {
    vi.resetModules();
    store.submitResult = { ok: false, reason: "PROPOSAL_LIMIT_REACHED" };
    store.createCampaignResult = {
      error: "ACTIVE_CAMPAIGN_LIMIT",
      limit: 3,
      active: 3,
    };
  });

  it("returns creator-safe copy when proposal volume is capped", async () => {
    const { POST } = await import("@/app/api/public/proposals/submit/route");
    const res = await POST(
      jsonRequest("http://localhost/api/public/proposals/submit", {
        draftId: "00000000-0000-4000-8000-000000000001",
        scope: { reelsCount: 1, storiesCount: 0, adUsageDays: 0 },
      }),
    );
    const body = (await res.json()) as { error: string; code: string };

    expect(res.status).toBe(403);
    expect(body).toMatchObject({
      error: "This brand is not accepting new proposals right now.",
      code: "PROPOSAL_LIMIT_REACHED",
    });
  });

  it("returns plan details when active campaign limit is reached", async () => {
    const { POST } = await import("@/app/api/admin/campaigns/route");
    const res = await POST(
      jsonRequest("http://localhost/api/admin/campaigns", {
        name: "Fourth Active Campaign",
        slug: "fourth-active-campaign",
        isActive: true,
        minFollowers: 10000,
        minEngagementRate: 2,
        baseRatePer10kCents: 10000,
        ratePerReelCents: 25000,
        ratePerStoryCents: 7500,
        adUsage30DayMultiplier: 1.2,
        adUsage90DayMultiplier: 1.4,
      }),
    );
    const body = (await res.json()) as {
      code: string;
      limit: number;
      active: number;
    };

    expect(res.status).toBe(409);
    expect(body).toMatchObject({
      code: "ACTIVE_CAMPAIGN_LIMIT",
      limit: 3,
      active: 3,
    });
  });
});
