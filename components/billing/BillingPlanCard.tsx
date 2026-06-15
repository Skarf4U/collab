import type { SubscriptionStatus } from "@prisma/client";

import { ManageSubscriptionButton } from "@/components/billing/ManageSubscriptionButton";
import { PricingPlanCta } from "@/components/marketing/PricingPlanCta";
import { cn } from "@/lib/cn";
import {
  STATUS_BADGE_THEMES,
  getPlanTheme,
} from "@/lib/marketing/planThemes";
import {
  formatPlanPrice,
  getPlanById,
  type PlanId,
} from "@/lib/marketing/plans";

const STATUS_LABELS: Record<SubscriptionStatus, string> = {
  TRIALING: "Trialing",
  ACTIVE: "Active",
  PAST_DUE: "Past due",
  CANCELED: "Canceled",
  INCOMPLETE: "Incomplete",
  INCOMPLETE_EXPIRED: "Expired",
  UNPAID: "Unpaid",
};

const STATUS_VARIANT: Record<
  SubscriptionStatus,
  "default" | "success" | "warning" | "danger" | "muted"
> = {
  TRIALING: "default",
  ACTIVE: "success",
  PAST_DUE: "warning",
  CANCELED: "muted",
  INCOMPLETE: "warning",
  INCOMPLETE_EXPIRED: "muted",
  UNPAID: "danger",
};

const PILL_BASE =
  "inline-flex h-13 items-center justify-center rounded-full px-8 font-mono text-sm font-medium tracking-wide uppercase transition-colors";

function formatDate(value: string | null): string | null {
  if (!value) return null;
  return new Date(value).toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

type BillingPlanCardProps = {
  planId: PlanId;
  status: SubscriptionStatus;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  /** Show the "Upgrade to Team" action (true when currently on Pro). */
  canUpgradeToTeam: boolean;
};

export function BillingPlanCard({
  planId,
  status,
  trialEndsAt,
  currentPeriodEnd,
  cancelAtPeriodEnd,
  canUpgradeToTeam,
}: BillingPlanCardProps) {
  const plan = getPlanById(planId);
  const theme = getPlanTheme(planId);
  const teamTheme = getPlanTheme("team");
  const statusVariant = STATUS_VARIANT[status];
  const statusBadgeStyle = STATUS_BADGE_THEMES[planId][statusVariant];
  const trialEnds = formatDate(trialEndsAt);
  const periodEnds = formatDate(currentPeriodEnd);

  return (
    <div className={cn("rounded-3xl p-8", theme.card)}>
      <div className="flex flex-wrap items-center gap-2.5">
        <h2
          className={cn(
            "font-display text-3xl leading-[0.95] font-extrabold tracking-tighter text-balance sm:text-4xl",
            theme.title,
          )}
        >
          {plan.name}
        </h2>
        <span
          className={cn(
            "shrink-0 rounded-full px-3 py-1 font-mono text-xs font-medium tracking-wide uppercase",
            statusBadgeStyle,
          )}
        >
          {STATUS_LABELS[status]}
        </span>
      </div>

      <p className="mt-6 flex items-baseline gap-1 tabular-nums">
        <span
          className={cn(
            "font-display text-5xl font-extrabold tracking-tighter",
            theme.price,
          )}
        >
          {formatPlanPrice(plan.priceMonthlyCents)}
        </span>
        <span className={cn("text-sm", theme.priceSuffix)}>/mo</span>
      </p>

      <div className={cn("mt-4 space-y-1 text-sm", theme.tagline)}>
        {status === "TRIALING" && trialEnds ? (
          <p>Trial ends {trialEnds}.</p>
        ) : null}
        {cancelAtPeriodEnd && periodEnds ? (
          <p className={planId === "team" ? "text-amber-300" : "text-amber-600"}>
            Cancels at the end of the period on {periodEnds}.
          </p>
        ) : periodEnds && status !== "TRIALING" ? (
          <p>Renews {periodEnds}.</p>
        ) : null}
        {status === "PAST_DUE" ? (
          <p className={planId === "team" ? "text-amber-300" : "text-amber-600"}>
            Your last payment failed. Update your payment method to avoid
            interruption.
          </p>
        ) : null}
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <ManageSubscriptionButton
          variant="ghost"
          className={cn(PILL_BASE, theme.secondaryCta)}
        />
        {canUpgradeToTeam ? (
          <PricingPlanCta
            cta={{
              kind: "checkout",
              planId: "team",
              label: "Upgrade to Team",
            }}
            className={cn(PILL_BASE, teamTheme.cta)}
          />
        ) : null}
      </div>
    </div>
  );
}
