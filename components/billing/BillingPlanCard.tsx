import type { SubscriptionStatus } from "@prisma/client";

import { cn } from "@/lib/cn";
import { CheckoutButton } from "@/components/billing/CheckoutButton";
import { ManageSubscriptionButton } from "@/components/billing/ManageSubscriptionButton";

const STATUS_LABELS: Record<SubscriptionStatus, string> = {
  TRIALING: "Trialing",
  ACTIVE: "Active",
  PAST_DUE: "Past due",
  CANCELED: "Canceled",
  INCOMPLETE: "Incomplete",
  INCOMPLETE_EXPIRED: "Expired",
  UNPAID: "Unpaid",
};

const STATUS_STYLES: Record<SubscriptionStatus, string> = {
  TRIALING: "bg-primary/10 text-primary",
  ACTIVE: "bg-emerald-500/10 text-emerald-600",
  PAST_DUE: "bg-amber-500/10 text-amber-600",
  CANCELED: "bg-surface-muted text-muted-foreground",
  INCOMPLETE: "bg-amber-500/10 text-amber-600",
  INCOMPLETE_EXPIRED: "bg-surface-muted text-muted-foreground",
  UNPAID: "bg-danger/10 text-danger",
};

function formatDate(value: string | null): string | null {
  if (!value) return null;
  return new Date(value).toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

type BillingPlanCardProps = {
  planName: string;
  priceLabel: string;
  status: SubscriptionStatus;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  /** Show the "Upgrade to Team" action (true when currently on Pro). */
  canUpgradeToTeam: boolean;
};

export function BillingPlanCard({
  planName,
  priceLabel,
  status,
  trialEndsAt,
  currentPeriodEnd,
  cancelAtPeriodEnd,
  canUpgradeToTeam,
}: BillingPlanCardProps) {
  const trialEnds = formatDate(trialEndsAt);
  const periodEnds = formatDate(currentPeriodEnd);

  return (
    <div className="rounded-2xl bg-surface p-6 ring-1 ring-border">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              {planName}
            </h2>
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-xs font-medium",
                STATUS_STYLES[status],
              )}
            >
              {STATUS_LABELS[status]}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{priceLabel}</p>
        </div>
      </div>

      <div className="mt-4 space-y-1 text-sm text-muted-foreground">
        {status === "TRIALING" && trialEnds ? (
          <p>Trial ends {trialEnds}.</p>
        ) : null}
        {cancelAtPeriodEnd && periodEnds ? (
          <p className="text-amber-600">
            Cancels at the end of the period on {periodEnds}.
          </p>
        ) : periodEnds && status !== "TRIALING" ? (
          <p>Renews {periodEnds}.</p>
        ) : null}
        {status === "PAST_DUE" ? (
          <p className="text-amber-600">
            Your last payment failed. Update your payment method to avoid
            interruption.
          </p>
        ) : null}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <ManageSubscriptionButton />
        {canUpgradeToTeam ? (
          <CheckoutButton planId="team" variant="primary" fullWidth={false}>
            Upgrade to Team
          </CheckoutButton>
        ) : null}
      </div>
    </div>
  );
}
