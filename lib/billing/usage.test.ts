import { describe, expect, it, vi } from "vitest";

// usage.ts imports the Prisma client at module load; stub it for pure tests.
vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { currentUsagePeriod } from "@/lib/billing/usage";

describe("currentUsagePeriod", () => {
  it("returns the UTC month bounds for a mid-month date", () => {
    const { periodStart, periodEnd } = currentUsagePeriod(
      new Date("2026-06-15T08:30:00Z"),
    );
    expect(periodStart.toISOString()).toBe("2026-06-01T00:00:00.000Z");
    expect(periodEnd.toISOString()).toBe("2026-07-01T00:00:00.000Z");
  });

  it("rolls over to the next year at the December boundary", () => {
    const { periodStart, periodEnd } = currentUsagePeriod(
      new Date("2026-12-31T23:59:59Z"),
    );
    expect(periodStart.toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(periodEnd.toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });

  it("includes the exact month-start instant in the current period", () => {
    const { periodStart } = currentUsagePeriod(
      new Date("2026-06-01T00:00:00Z"),
    );
    expect(periodStart.toISOString()).toBe("2026-06-01T00:00:00.000Z");
  });
});
