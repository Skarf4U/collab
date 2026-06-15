import type { Metadata } from "next";

import { auth } from "@/auth";
import { FinalCta } from "@/components/marketing/FinalCta";
import { LandingNav } from "@/components/marketing/LandingNav";
import { PricingComparison } from "@/components/marketing/PricingComparison";
import { PricingFaq } from "@/components/marketing/PricingFaq";
import { PricingHero } from "@/components/marketing/PricingHero";
import { PricingPlans } from "@/components/marketing/PricingPlans";
import type { PlanCta } from "@/components/marketing/PricingPlanCta";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { dashboardPath } from "@/lib/auth/dashboardPath";
import { getBrandBillingAccess } from "@/lib/billing/getBrandBilling";
import { PLANS, getPricingCta, type PlanId } from "@/lib/marketing/plans";

export const metadata: Metadata = {
  title: "Pricing | Collab",
  description:
    "Collab Pro and Team plans for Instagram brands. Automate creator intake, DM triage, and upfront payout estimates.",
  alternates: {
    canonical: "/pricing",
  },
};

function buildPlanCta(
  planId: PlanId,
  isSubscribedBrand: boolean,
  currentPlanId: PlanId | null,
): PlanCta {
  if (isSubscribedBrand) {
    // Brand with an active subscription: plan changes go through billing.
    if (currentPlanId === planId) {
      return { kind: "current", label: "Current plan" };
    }
    return { kind: "link", href: "/admin/settings/billing", label: "Manage plan" };
  }
  // Brand without a subscription -> start Checkout directly. The checkout API
  // requires an authenticated brand; signed-out users get an auth redirect, so
  // route them through signup first while preserving the chosen plan.
  return { kind: "checkout", planId, label: "Start 14-day trial" };
}

export default async function PricingPage() {
  const session = await auth();
  const userType = session?.user?.userType;
  const dashboardHref = userType ? dashboardPath(userType) : null;

  const isBrand = userType === "BRAND" && Boolean(session?.user?.brandId);
  let currentPlanId: PlanId | null = null;
  if (isBrand && session?.user?.brandId) {
    const access = await getBrandBillingAccess(session.user.brandId);
    if (access.ok) currentPlanId = access.planId;
  }
  const isSubscribedBrand = isBrand && currentPlanId !== null;

  const ctas = Object.fromEntries(
    PLANS.map((plan) => {
      if (isBrand) {
        return [plan.id, buildPlanCta(plan.id, isSubscribedBrand, currentPlanId)];
      }
      // Signed-out (or creator) visitors go to signup carrying the plan choice.
      return [
        plan.id,
        {
          kind: "link",
          href: `/brand/signup?plan=${plan.id}`,
          label: "Start 14-day trial",
        } satisfies PlanCta,
      ];
    }),
  ) as Record<PlanId, PlanCta>;

  const finalCta = getPricingCta(userType);

  return (
    <div className="min-h-dvh bg-background">
      <LandingNav dashboardHref={dashboardHref} />

      <main>
        <PricingHero />
        <PricingPlans ctas={ctas} />
        <PricingComparison />
        <PricingFaq />
        <FinalCta primaryHref={finalCta.href} primaryLabel={finalCta.label} />
      </main>

      <SiteFooter />
    </div>
  );
}
