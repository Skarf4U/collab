import { prisma } from "@/lib/prisma";

export type UsagePeriodBounds = {
  /** Inclusive UTC month start. */
  periodStart: Date;
  /** Exclusive next UTC month start. */
  periodEnd: Date;
};

/** Returns the UTC calendar-month bounds containing `now` (defaults to now). */
export function currentUsagePeriod(now: Date = new Date()): UsagePeriodBounds {
  const periodStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0),
  );
  const periodEnd = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 0, 0, 0, 0),
  );
  return { periodStart, periodEnd };
}

/** Proposals created by a brand in the current UTC month (0 if none yet). */
export async function getProposalsUsedThisPeriod(
  brandId: string,
  now: Date = new Date(),
): Promise<number> {
  const { periodStart } = currentUsagePeriod(now);
  const row = await prisma.brandUsagePeriod.findUnique({
    where: { brandId_periodStart: { brandId, periodStart } },
    select: { proposalsCreated: true },
  });
  return row?.proposalsCreated ?? 0;
}

/**
 * Atomically increment the brand's proposal counter for the current UTC month,
 * creating the period row on first use. Safe to call once per created proposal.
 */
export async function recordProposalCreated(
  brandId: string,
  now: Date = new Date(),
): Promise<void> {
  const { periodStart, periodEnd } = currentUsagePeriod(now);
  await prisma.brandUsagePeriod.upsert({
    where: { brandId_periodStart: { brandId, periodStart } },
    create: { brandId, periodStart, periodEnd, proposalsCreated: 1 },
    update: { proposalsCreated: { increment: 1 } },
  });
}
