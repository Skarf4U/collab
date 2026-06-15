import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { signinPath } from "@/lib/auth/dashboardPath";
import { getBrandBilling } from "@/lib/billing/getBrandBilling";
import {
  PLANS,
  formatPlanPrice,
  getPlanById,
} from "@/lib/marketing/plans";
import { AutoCheckout } from "@/components/billing/AutoCheckout";
import { BillingPlanCard } from "@/components/billing/BillingPlanCard";
import { BillingUsage } from "@/components/billing/BillingUsage";
import { CheckoutButton } from "@/components/billing/CheckoutButton";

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
    <div className="mx-auto max-w-2xl">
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
            planName={getPlanById(planId).name}
            priceLabel={`${formatPlanPrice(getPlanById(planId).priceMonthlyCents)}/mo`}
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
        <div className="grid gap-4 sm:grid-cols-2">
          {PLANS.map((plan) => (
            <div
              key={plan.id}
              className="flex flex-col rounded-2xl bg-surface p-6 ring-1 ring-border"
            >
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                {plan.name}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {plan.tagline}
              </p>
              <p className="mt-4 text-2xl font-semibold tracking-tight text-foreground">
                {formatPlanPrice(plan.priceMonthlyCents)}
                <span className="text-base font-normal text-muted-foreground">
                  /mo
                </span>
              </p>
              <ul className="mt-4 flex-1 space-y-2 text-sm text-muted-foreground">
                {plan.features.slice(0, 4).map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
              <div className="mt-6">
                <CheckoutButton planId={plan.id}>
                  Start 14-day trial
                </CheckoutButton>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
