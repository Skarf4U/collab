const STEPS = [
  {
    step: "01",
    title: "Set your pricing and match rules",
    body: "Define minimum followers, engagement, and per-deliverable rates once. Collab uses them to score every creator who applies.",
    visual: "rules",
  },
  {
    step: "02",
    title: "Share your link and connect Instagram",
    body: "Drop your branded intake link anywhere, and route inbound DMs straight into the same pipeline — no manual triage.",
    visual: "intake",
  },
  {
    step: "03",
    title: "Auto-triage applicants and lock the contract",
    body: "Vetted matches arrive pre-priced with clear deliverables and payouts. Approve, counter, or pass in a click.",
    visual: "triage",
  },
] as const;

type StepVisual = (typeof STEPS)[number]["visual"];

function RuleRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl bg-surface-muted px-3 py-1.5">
      <div className="min-w-0">
        <p className="font-mono text-[8px] tracking-wide text-muted-foreground uppercase">
          {label}
        </p>
        <p className="mt-0.5 text-xs font-semibold text-foreground tabular-nums">
          {value}
        </p>
      </div>
      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
        <svg viewBox="0 0 20 20" fill="none" aria-hidden className="size-2.5">
          <path
            d="M5 10.5 8.2 14 15 6"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </div>
  );
}

function MatchRulesVisual() {
  return (
    <div className="relative h-40 overflow-hidden rounded-2xl bg-surface-muted p-4 ring-1 ring-border">
      <div className="absolute -right-8 -bottom-10 h-28 w-28 rounded-full bg-primary/25 blur-2xl" />
      <div className="relative rounded-xl bg-surface p-3 shadow-xl shadow-zinc-950/10 ring-1 ring-zinc-950/5">
        <div className="flex items-center justify-between gap-3">
          <p className="font-mono text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
            Match rules
          </p>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-tier-green-soft px-2 py-1 font-mono text-[9px] font-medium tracking-wide text-tier-green uppercase">
            <span className="size-1.5 rounded-full bg-tier-green" />
            Green
          </span>
        </div>
        <div className="mt-3 grid gap-1.5">
          <RuleRow label="Followers" value="50K+ minimum" />
          <RuleRow label="Engagement" value="4.5% minimum" />
          <RuleRow label="Reels" value="$600 rate" />
        </div>
      </div>
    </div>
  );
}

function IntakeVisual() {
  return (
    <div className="relative h-40 overflow-hidden rounded-2xl bg-surface-muted p-4 ring-1 ring-border">
      <div className="absolute -right-8 -top-10 h-28 w-28 rounded-full bg-primary/25 blur-2xl" />
      <div className="absolute inset-x-4 top-4 min-h-44 rounded-xl bg-surface p-3 shadow-xl shadow-zinc-950/10 ring-1 ring-zinc-950/5">
        <div className="flex items-center gap-2">
          <span className="size-6 rounded-full bg-[conic-gradient(at_top_left,#feda75,#fa7e1e,#d62976,#962fbf,#4f5bd5)] border border-border" />
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold leading-none text-foreground">
              Acme
            </p>
            <p className="mt-px text-[8px] text-muted-foreground">
              Business chat
            </p>
          </div>
        </div>

        <div className="mt-2 space-y-1">
          <p className="ml-auto w-fit max-w-[70%] rounded-2xl rounded-br-sm bg-primary px-3 py-1.5 text-xs leading-snug text-primary-foreground">
            Would love to send UGC for your launch.
          </p>
          <p className="mr-auto w-fit max-w-[86%] rounded-2xl rounded-bl-sm bg-[#EFEFEF] px-3 py-1.5 text-xs leading-snug text-zinc-900">
            How many Reels?
          </p>
        </div>

        <div className="mt-1.5 flex flex-wrap gap-1">
          {["0", "1", "2", "3", "4", "5"].map((chip) => (
            <span
              key={chip}
              className={`inline-flex h-6 min-w-7 items-center justify-center rounded-full px-2 text-xs font-medium ${
                chip === "2"
                  ? "bg-primary text-primary-foreground"
                  : "bg-[#EFEFEF] text-zinc-900"
              }`}
            >
              {chip}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function ApplicantRow({
  handle,
  payout,
  active = false,
}: {
  handle: string;
  payout: string;
  active?: boolean;
}) {
  return (
    <div
      className={`grid grid-cols-[1fr_auto] items-center gap-3 rounded-2xl px-3 py-2 ${
        active ? "bg-primary/10 ring-1 ring-primary/30" : "bg-surface-muted"
      }`}
    >
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold text-foreground">{handle}</p>
        <p className="font-mono text-[9px] tracking-wide text-muted-foreground uppercase">
          Green match
        </p>
      </div>
      <span className="font-mono text-xs font-medium text-foreground tabular-nums">
        {payout}
      </span>
    </div>
  );
}

function TriageVisual() {
  return (
    <div className="relative h-40 overflow-hidden rounded-2xl bg-surface-muted p-4 ring-1 ring-border">
      <div className="absolute -left-8 -top-10 h-28 w-28 rounded-full bg-primary/25 blur-2xl" />
      <div className="relative space-y-2 rounded-xl bg-surface p-3 shadow-xl shadow-zinc-950/10 ring-1 ring-zinc-950/5">
        <ApplicantRow handle="@maya.makes" payout="$1,450" active />
        <ApplicantRow handle="@fitkitchen" payout="$820" />
        <ApplicantRow handle="@studioelle" payout="$640" />
      </div>
    </div>
  );
}

function StepVisual({ visual }: { visual: StepVisual }) {
  switch (visual) {
    case "rules":
      return <MatchRulesVisual />;
    case "intake":
      return <IntakeVisual />;
    case "triage":
      return <TriageVisual />;
    default:
      return null;
  }
}

export function HowItWorks() {
  return (
    <section className="bg-background px-4 pb-20 sm:px-6 sm:pb-28">
      <div className="mx-auto max-w-6xl">
        <h2 className="max-w-2xl font-display text-3xl leading-[0.95] font-extrabold tracking-tighter text-zinc-950 text-balance sm:text-5xl">
          From first DM to signed deal
        </h2>
        <p className="mt-4 max-w-xl text-lg leading-tight text-muted-foreground">
          Three steps replace the spreadsheets, the back-and-forth, and the
          guesswork.
        </p>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {STEPS.map((s) => (
            <div
              key={s.step}
              className="rounded-3xl border border-border bg-surface p-5  sm:p-6"
            >
              <div aria-hidden>
                <StepVisual visual={s.visual} />
              </div>
              <div className="mt-6">
                <span className="inline-flex rounded-full bg-surface-muted px-2.5 py-1 font-mono text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                  Step {s.step}
                </span>
                <h3 className="mt-4 text-xl font-semibold text-foreground tracking-tight leading-[1.2]">
                  {s.title}
                </h3>
                <p className="mt-3 text-sm leading-tight text-muted-foreground">
                  {s.body}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
