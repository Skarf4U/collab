import { ChecklistIcon } from "@/components/marketing/ChecklistIcon";
import { cn } from "@/lib/cn";
import { getPlanTheme } from "@/lib/marketing/planThemes";
import { formatPlanPrice, type PlanDefinition } from "@/lib/marketing/plans";

type PlanPricingCardProps = {
  plan: PlanDefinition;
  footer: React.ReactNode;
  headingId?: string;
};

export function PlanPricingCard({
  plan,
  footer,
  headingId = `plan-${plan.id}`,
}: PlanPricingCardProps) {
  const theme = getPlanTheme(plan.id);

  return (
    <section
      aria-labelledby={headingId}
      className={cn("flex flex-col rounded-3xl p-8 sm:p-10", theme.card)}
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <h3
          id={headingId}
          className={cn(
            "font-display text-3xl leading-[0.95] font-extrabold tracking-tighter text-balance sm:text-4xl",
            theme.title,
          )}
        >
          {plan.name}
        </h3>
        {plan.badge ? (
          <span
            className={cn(
              "shrink-0 font-mono text-xs font-medium tracking-wide uppercase",
              theme.badge,
            )}
          >
            {plan.badge}
          </span>
        ) : null}
      </div>
      <p className={cn("mt-2 text-sm leading-tight", theme.tagline)}>
        {plan.tagline}
      </p>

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

      <ul
        className={cn("mt-6 space-y-3", theme.featureText)}
        style={{ ["--check-mark" as string]: theme.checkMark }}
      >
        {plan.features.map((feature) => (
          <li
            key={feature}
            className="flex items-center gap-3 text-sm leading-tight"
          >
            <ChecklistIcon
              className={cn("h-5 w-5 shrink-0", theme.iconClassName)}
            />
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      {footer}
    </section>
  );
}
