import { beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";

const store = vi.hoisted(() => ({
  result: { ok: true } as unknown,
  calls: [] as unknown[][],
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

vi.mock("@/lib/services/adminProposalService", () => ({
  sendInstagramReply: async (...args: unknown[]) => {
    store.calls.push(args);
    return store.result;
  },
}));

function request(text: string): Request {
  return new Request("http://localhost/api/admin/proposals/p1/instagram-message", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
}

const ctx = {
  params: Promise.resolve({ proposalId: "proposal_1" }),
} as RouteContext<"/api/admin/proposals/[proposalId]/instagram-message">;

describe("dashboard Instagram reply route", () => {
  beforeEach(() => {
    vi.resetModules();
    store.result = { ok: true };
    store.calls = [];
  });

  it("sends admin-composed DMs with brand and member context", async () => {
    const { POST } = await import(
      "@/app/api/admin/proposals/[proposalId]/instagram-message/route"
    );
    const res = await POST(request("Thanks for reaching out"), ctx);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(store.calls).toEqual([
      ["brand_1", "proposal_1", "Thanks for reaching out", "member_1"],
    ]);
  });

  it("returns service errors for closed DM windows", async () => {
    store.result = {
      ok: false,
      reason: "WINDOW_CLOSED",
      message: "The 24-hour messaging window has closed.",
    };

    const { POST } = await import(
      "@/app/api/admin/proposals/[proposalId]/instagram-message/route"
    );
    const res = await POST(request("Following up"), ctx);
    const body = (await res.json()) as { error: string };

    expect(res.status).toBe(400);
    expect(body.error).toBe("The 24-hour messaging window has closed.");
  });

  it("validates empty message bodies", async () => {
    const { POST } = await import(
      "@/app/api/admin/proposals/[proposalId]/instagram-message/route"
    );
    const res = await POST(request(""), ctx);

    expect(res.status).toBe(400);
    expect(store.calls).toHaveLength(0);
  });
});
