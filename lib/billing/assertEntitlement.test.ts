import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getPlanEntitlements } from "@/lib/marketing/plans";

const mocks = vi.hoisted(() => ({
  enforcement: true,
  used: 0,
  access: null as unknown,
}));

vi.mock("@/lib/billing/entitlements", async (importActual) => {
  const actual = await importActual<typeof import("@/lib/billing/entitlements")>();
  return {
    ...actual,
    billingEnforcementEnabled: () => mocks.enforcement,
  };
});

vi.mock("@/lib/billing/getBrandBilling", () => ({
  getBrandBillingAccess: async () => mocks.access,
}));

vi.mock("@/lib/billing/usage", () => ({
  getProposalsUsedThisPeriod: async () => mocks.used,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { campaign: { count: async () => 0 } },
}));

const proAccess = {
  ok: true as const,
  planId: "pro" as const,
  status: "ACTIVE",
  entitlements: getPlanEntitlements("pro"),
};

const teamAccess = {
  ok: true as const,
  planId: "team" as const,
  status: "ACTIVE",
  entitlements: getPlanEntitlements("team"),
};

describe("assertCanCreateProposal", () => {
  beforeEach(() => {
    mocks.enforcement = true;
    mocks.used = 0;
    mocks.access = proAccess;
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("allows when enforcement is disabled regardless of usage", async () => {
    mocks.enforcement = false;
    mocks.used = 9999;
    const { assertCanCreateProposal } = await import(
      "@/lib/billing/assertEntitlement"
    );
    expect(await assertCanCreateProposal("brand_1")).toEqual({ ok: true });
  });

  it("blocks when there is no active subscription", async () => {
    mocks.access = { ok: false, reason: "NO_SUBSCRIPTION" };
    const { assertCanCreateProposal } = await import(
      "@/lib/billing/assertEntitlement"
    );
    const result = await assertCanCreateProposal("brand_1");
    expect(result).toEqual({
      ok: false,
      reason: "NO_SUBSCRIPTION",
      limit: 0,
      used: 0,
    });
  });

  it("allows Pro at 0 and 74 used, blocks at 75 and 76", async () => {
    const { assertCanCreateProposal } = await import(
      "@/lib/billing/assertEntitlement"
    );

    mocks.used = 0;
    expect(await assertCanCreateProposal("brand_1")).toEqual({ ok: true });

    mocks.used = 74;
    expect(await assertCanCreateProposal("brand_1")).toEqual({ ok: true });

    mocks.used = 75;
    expect(await assertCanCreateProposal("brand_1")).toEqual({
      ok: false,
      reason: "LIMIT_REACHED",
      limit: 75,
      used: 75,
    });

    mocks.used = 76;
    expect(await assertCanCreateProposal("brand_1")).toEqual({
      ok: false,
      reason: "LIMIT_REACHED",
      limit: 75,
      used: 76,
    });
  });

  it("never hard-caps Team (fair use)", async () => {
    mocks.access = teamAccess;
    mocks.used = 100000;
    const { assertCanCreateProposal } = await import(
      "@/lib/billing/assertEntitlement"
    );
    expect(await assertCanCreateProposal("brand_1")).toEqual({ ok: true });
  });
});
