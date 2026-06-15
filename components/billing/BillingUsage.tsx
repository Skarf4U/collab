import { cn } from "@/lib/cn";

type BillingUsageProps = {
  proposalsCreated: number;
  proposalsLimit: number | null;
  periodEnd: string;
};

export function BillingUsage({
  proposalsCreated,
  proposalsLimit,
  periodEnd,
}: BillingUsageProps) {
  const unlimited = proposalsLimit === null;
  const pct = unlimited
    ? 0
    : Math.min(100, Math.round((proposalsCreated / Math.max(1, proposalsLimit)) * 100));
  const nearLimit = !unlimited && pct >= 80;
  const resets = new Date(periodEnd).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

  return (
    <div className="rounded-2xl bg-surface p-6 ring-1 ring-border">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-medium text-foreground">
          Proposals this period
        </h2>
        <span className="text-sm text-muted-foreground">Resets {resets}</span>
      </div>

      <p className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
        {proposalsCreated}
        {unlimited ? (
          <span className="ml-2 text-base font-normal text-muted-foreground">
            / Fair use
          </span>
        ) : (
          <span className="ml-2 text-base font-normal text-muted-foreground">
            / {proposalsLimit}
          </span>
        )}
      </p>

      {!unlimited ? (
        <div
          className="mt-4 h-2 w-full overflow-hidden rounded-full bg-surface-muted"
          role="progressbar"
          aria-valuenow={proposalsCreated}
          aria-valuemin={0}
          aria-valuemax={proposalsLimit ?? undefined}
        >
          <div
            className={cn(
              "h-full rounded-full transition-all",
              nearLimit ? "bg-danger" : "bg-primary",
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
      ) : null}

      {nearLimit ? (
        <p className="mt-3 text-sm text-danger">
          You&apos;re close to your monthly limit. Upgrade to keep accepting
          proposals.
        </p>
      ) : null}
    </div>
  );
}
