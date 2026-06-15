import { PlanPricingCard } from "@/components/marketing/PlanPricingCard";
import { ChecklistIcon } from "@/components/marketing/ChecklistIcon";
import {
  PricingPlanCta,
  type PlanCta,
} from "@/components/marketing/PricingPlanCta";
import { cn } from "@/lib/cn";
import { getPlanTheme } from "@/lib/marketing/planThemes";
import {
  PLANS,
  PRICING_FOOTNOTES,
  SHARED_FEATURES,
  type PlanId,
} from "@/lib/marketing/plans";

type PricingPlansProps = {
  ctas: Record<PlanId, PlanCta>;
  /** When true, omits outer section padding (for embedding in admin layout). */
  embedded?: boolean;
};

export function PricingPlans({ ctas, embedded = false }: PricingPlansProps) {
  return (
    <section
      aria-labelledby="pricing-plans-heading"
      className={embedded ? undefined : "px-4 pb-16 sm:px-6 sm:pb-20"}
    >
      <div className={embedded ? undefined : "mx-auto max-w-5xl"}>
        <h2 id="pricing-plans-heading" className="sr-only">
          Subscription plans
        </h2>

        <div className="grid gap-6 md:grid-cols-2">
          {PLANS.map((plan) => {
            const theme = getPlanTheme(plan.id);

            return (
              <PlanPricingCard
                key={plan.id}
                plan={plan}
                footer={
                  <PricingPlanCta
                    cta={ctas[plan.id]}
                    className={cn(
                      "mt-8 inline-flex h-13 w-full items-center justify-center rounded-full px-8 font-mono text-sm font-medium tracking-wide uppercase transition-colors",
                      theme.cta,
                    )}
                  />
                }
              />
            );
          })}
        </div>

        <div
          className="mt-10 rounded-3xl bg-surface-muted p-7 sm:p-8"
          style={{ ["--check-mark" as string]: "#ffffff" }}
        >
          <p className="font-mono text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Included in every plan
          </p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {SHARED_FEATURES.map((feature) => (
              <li
                key={feature}
                className="flex items-center gap-3 text-sm leading-tight text-zinc-700"
              >
                <ChecklistIcon className="h-5 w-5 shrink-0 text-zinc-900" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </div>

        <ul className="mt-6 flex flex-col gap-1 text-center text-sm text-muted-foreground sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-6">
          {PRICING_FOOTNOTES.map((note) => (
            <li key={note}>{note}</li>
          ))}
          <li>
            <span className="text-muted-foreground">
              *Team proposal volume subject to fair use
            </span>
          </li>
        </ul>
      </div>
    </section>
  );
}
