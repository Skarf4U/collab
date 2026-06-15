import type { Campaign } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { decToNum } from "./campaignService";
import { assertCanActivateCampaign } from "@/lib/billing/assertEntitlement";
import type {
  CreateCampaignInput,
  UpdateCampaignInput,
} from "@/lib/validation/campaignSchemas";

export type ActiveCampaignLimitError = {
  error: "ACTIVE_CAMPAIGN_LIMIT";
  limit: number;
  active: number;
};

export type NoSubscriptionError = { error: "NO_SUBSCRIPTION" };

/** JSON-safe campaign with Decimals converted to numbers. */
export function serializeCampaign(campaign: Campaign) {
  return {
    id: campaign.id,
    brandId: campaign.brandId,
    name: campaign.name,
    slug: campaign.slug,
    isActive: campaign.isActive,
    minFollowers: campaign.minFollowers,
    minEngagementRate: decToNum(campaign.minEngagementRate),
    baseRatePer10kCents: campaign.baseRatePer10kCents,
    ratePerReelCents: campaign.ratePerReelCents,
    ratePerStoryCents: campaign.ratePerStoryCents,
    adUsage30DayMultiplier: decToNum(campaign.adUsage30DayMultiplier),
    adUsage90DayMultiplier: decToNum(campaign.adUsage90DayMultiplier),
    createdAt: campaign.createdAt.toISOString(),
    updatedAt: campaign.updatedAt.toISOString(),
  };
}

export async function listCampaigns(brandId: string) {
  const campaigns = await prisma.campaign.findMany({
    where: { brandId },
    orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }],
  });
  return campaigns.map(serializeCampaign);
}

export type SlugConflict = { error: "SLUG_TAKEN" };

export async function createCampaign(
  brandId: string,
  input: CreateCampaignInput,
) {
  const existing = await prisma.campaign.findUnique({
    where: { brandId_slug: { brandId, slug: input.slug } },
  });
  if (existing) return { error: "SLUG_TAKEN" } as const;

  const shouldActivate = input.isActive === true;

  // Plans with multiple active slots (Team) block at the cap; single-slot plans
  // (Pro) replace the active campaign (deactivate-others) and never block.
  let replaceActive = false;
  if (shouldActivate) {
    const gate = await assertCanActivateCampaign(brandId);
    if (!gate.ok) {
      if (gate.reason === "NO_SUBSCRIPTION") {
        return { error: "NO_SUBSCRIPTION" } as const;
      }
      return {
        error: "ACTIVE_CAMPAIGN_LIMIT",
        limit: gate.limit,
        active: gate.active,
      } as const;
    }
    replaceActive = gate.limit <= 1;
  }

  const campaign = await prisma.$transaction(async (tx) => {
    if (shouldActivate && replaceActive) {
      await tx.campaign.updateMany({
        where: { brandId, isActive: true },
        data: { isActive: false },
      });
    }
    return tx.campaign.create({
      data: {
        brandId,
        name: input.name,
        slug: input.slug,
        isActive: shouldActivate,
        minFollowers: input.minFollowers,
        minEngagementRate: input.minEngagementRate,
        baseRatePer10kCents: input.baseRatePer10kCents,
        ratePerReelCents: input.ratePerReelCents,
        ratePerStoryCents: input.ratePerStoryCents,
        adUsage30DayMultiplier: input.adUsage30DayMultiplier,
        adUsage90DayMultiplier: input.adUsage90DayMultiplier,
      },
    });
  });

  return { campaign: serializeCampaign(campaign) };
}

export type CampaignMutationError =
  | { error: "NOT_FOUND" }
  | { error: "SLUG_TAKEN" };

export async function updateCampaign(
  brandId: string,
  campaignId: string,
  input: UpdateCampaignInput,
) {
  const existing = await prisma.campaign.findFirst({
    where: { id: campaignId, brandId },
  });
  if (!existing) return { error: "NOT_FOUND" } as const;

  if (input.slug && input.slug !== existing.slug) {
    const slugOwner = await prisma.campaign.findUnique({
      where: { brandId_slug: { brandId, slug: input.slug } },
    });
    if (slugOwner && slugOwner.id !== campaignId) {
      return { error: "SLUG_TAKEN" } as const;
    }
  }

  const shouldActivate = input.isActive === true;

  let replaceActive = false;
  if (shouldActivate) {
    const gate = await assertCanActivateCampaign(brandId, {
      excludeCampaignId: campaignId,
    });
    if (!gate.ok) {
      if (gate.reason === "NO_SUBSCRIPTION") {
        return { error: "NO_SUBSCRIPTION" } as const;
      }
      return {
        error: "ACTIVE_CAMPAIGN_LIMIT",
        limit: gate.limit,
        active: gate.active,
      } as const;
    }
    replaceActive = gate.limit <= 1;
  }

  const campaign = await prisma.$transaction(async (tx) => {
    if (shouldActivate && replaceActive) {
      await tx.campaign.updateMany({
        where: { brandId, isActive: true, id: { not: campaignId } },
        data: { isActive: false },
      });
    }
    return tx.campaign.update({
      where: { id: campaignId },
      data: {
        name: input.name,
        slug: input.slug,
        isActive: input.isActive,
        minFollowers: input.minFollowers,
        minEngagementRate: input.minEngagementRate,
        baseRatePer10kCents: input.baseRatePer10kCents,
        ratePerReelCents: input.ratePerReelCents,
        ratePerStoryCents: input.ratePerStoryCents,
        adUsage30DayMultiplier: input.adUsage30DayMultiplier,
        adUsage90DayMultiplier: input.adUsage90DayMultiplier,
      },
    });
  });

  return { campaign: serializeCampaign(campaign) };
}

export async function activateCampaign(brandId: string, campaignId: string) {
  const existing = await prisma.campaign.findFirst({
    where: { id: campaignId, brandId },
  });
  if (!existing) return { error: "NOT_FOUND" } as const;

  const gate = await assertCanActivateCampaign(brandId, {
    excludeCampaignId: campaignId,
  });
  if (!gate.ok) {
    if (gate.reason === "NO_SUBSCRIPTION") {
      return { error: "NO_SUBSCRIPTION" } as const;
    }
    return {
      error: "ACTIVE_CAMPAIGN_LIMIT",
      limit: gate.limit,
      active: gate.active,
    } as const;
  }
  const replaceActive = gate.limit <= 1;

  const campaign = await prisma.$transaction(async (tx) => {
    if (replaceActive) {
      await tx.campaign.updateMany({
        where: { brandId, isActive: true, id: { not: campaignId } },
        data: { isActive: false },
      });
    }
    return tx.campaign.update({
      where: { id: campaignId },
      data: { isActive: true },
    });
  });

  return { campaign: serializeCampaign(campaign) };
}
