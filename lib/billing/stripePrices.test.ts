import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ORIGINAL_ENV = { ...process.env };

describe("planIdFromStripePriceId", () => {
  beforeEach(() => {
    vi.resetModules();
    process.env.STRIPE_PRICE_PRO_MONTHLY = "price_pro_123";
    process.env.STRIPE_PRICE_TEAM_MONTHLY = "price_team_456";
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("maps configured price ids back to plan ids", async () => {
    const { planIdFromStripePriceId } = await import("@/lib/billing/stripePrices");
    expect(planIdFromStripePriceId("price_pro_123")).toBe("pro");
    expect(planIdFromStripePriceId("price_team_456")).toBe("team");
  });

  it("returns null for unknown price ids", async () => {
    const { planIdFromStripePriceId } = await import("@/lib/billing/stripePrices");
    expect(planIdFromStripePriceId("price_unknown")).toBeNull();
  });

  it("requireStripePriceId throws when a plan price is unset", async () => {
    delete process.env.STRIPE_PRICE_TEAM_MONTHLY;
    vi.resetModules();
    const { requireStripePriceId } = await import("@/lib/billing/stripePrices");
    expect(() => requireStripePriceId("team")).toThrow(/not configured/i);
    expect(requireStripePriceId("pro")).toBe("price_pro_123");
  });
});
