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
    : Math.min(
        100,
        Math.round((proposalsCreated / Math.max(1, proposalsLimit)) * 100),
      );
  const nearLimit = !unlimited && pct >= 80;
  const resets = new Date(periodEnd).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

  return (
    <div className="rounded-3xl bg-surface-muted p-7 sm:p-8">
      <div className="flex items-baseline justify-between gap-4">
        <p className="font-mono text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Proposals this period
        </p>
        <span className="font-mono text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Resets {resets}
        </span>
      </div>

      <p className="mt-4 flex items-baseline gap-2 tabular-nums">
        <span className="font-display text-5xl font-extrabold tracking-tighter text-zinc-950">
          {proposalsCreated}
        </span>
        {unlimited ? (
          <span className="text-sm text-muted-foreground">/ Fair use</span>
        ) : (
          <span className="text-sm text-muted-foreground">
            / {proposalsLimit}
          </span>
        )}
      </p>

      {!unlimited ? (
        <div
          className="mt-4 h-2 w-full overflow-hidden rounded-full bg-zinc-200/60"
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
