import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { AutoCheckout } from "@/components/billing/AutoCheckout";
import { BillingPlanCard } from "@/components/billing/BillingPlanCard";
import { BillingUsage } from "@/components/billing/BillingUsage";
import { PricingPlans } from "@/components/marketing/PricingPlans";
import { signinPath } from "@/lib/auth/dashboardPath";
import { getBrandBilling } from "@/lib/billing/getBrandBilling";

export default async function BillingSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ required?: string; checkout?: string; start?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.brandId) redirect(signinPath("BRAND"));

  const { required, checkout, start } = await searchParams;
  const billing = await getBrandBilling(session.user.brandId);
  const { subscription, planId } = billing;
  const autoStartPlan =
    !subscription && (start === "pro" || start === "team") ? start : null;

  return (
    <div className="max-w-5xl">
      <div className="mb-6">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Billing
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your subscription, plan, and proposal usage.
        </p>
      </div>

      {required && !subscription ? (
        <div className="mb-6 rounded-2xl bg-amber-500/10 p-4 text-sm text-amber-700 ring-1 ring-amber-500/20">
          A subscription is required to access your dashboard. Choose a plan to
          continue.
        </div>
      ) : null}

      {checkout === "success" ? (
        <div className="mb-6 rounded-2xl bg-emerald-500/10 p-4 text-sm text-emerald-700 ring-1 ring-emerald-500/20">
          You&apos;re all set — your subscription is being activated. It may take
          a moment to appear here.
        </div>
      ) : null}

      {autoStartPlan ? <AutoCheckout planId={autoStartPlan} /> : null}

      {subscription && planId ? (
        <div className="space-y-6">
          <BillingPlanCard
            planId={planId}
            status={subscription.status}
            trialEndsAt={subscription.trialEndsAt?.toISOString() ?? null}
            currentPeriodEnd={subscription.currentPeriodEnd.toISOString()}
            cancelAtPeriodEnd={subscription.cancelAtPeriodEnd}
            canUpgradeToTeam={planId === "pro"}
          />
          <BillingUsage
            proposalsCreated={billing.usage.proposalsCreated}
            proposalsLimit={billing.usage.proposalsLimit}
            periodEnd={billing.usage.periodEnd.toISOString()}
          />
        </div>
      ) : (
        <PricingPlans
          embedded
          ctas={{
            pro: {
              kind: "checkout",
              planId: "pro",
              label: "Start 14-day trial",
            },
            team: {
              kind: "checkout",
              planId: "team",
              label: "Start 14-day trial",
            },
          }}
        />
      )}
    </div>
  );
}
