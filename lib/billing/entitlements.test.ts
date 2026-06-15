import { describe, expect, it } from "vitest";

import { getPlanEntitlements } from "@/lib/marketing/plans";

describe("getPlanEntitlements", () => {
  it("returns Pro limits with a hard proposal cap", () => {
    expect(getPlanEntitlements("pro")).toEqual({
      seats: 1,
      activeCampaigns: 1,
      proposalsPerMonth: 75,
      teamCollaboration: false,
      bulkActions: false,
    });
  });

  it("returns Team limits with fair-use (null) proposals and collaboration on", () => {
    expect(getPlanEntitlements("team")).toEqual({
      seats: 5,
      activeCampaigns: 3,
      proposalsPerMonth: null,
      teamCollaboration: true,
      bulkActions: true,
    });
  });
});
