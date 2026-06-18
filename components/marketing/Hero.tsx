import Link from "next/link";

import { HeroVisual } from "@/components/marketing/HeroVisual";

export function Hero({
  primaryHref,
  primaryLabel,
}: {
  primaryHref: string;
  primaryLabel: string;
}) {
  return (
    <section className="relative overflow-x-clip bg-background text-zinc-950">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      >
        <div className="absolute inset-y-0 left-1/2 grid w-full max-w-6xl -translate-x-1/2 grid-cols-4 lg:grid-cols-5">
          <span className="border-l border-border/40" />
          <span className="border-l border-border/40" />
          <span className="border-l border-border/40" />
          <span className="border-l border-border/40" />
          <span className="hidden border-l border-border/40 lg:block" />
        </div>
        <div className="absolute inset-x-0 top-0 h-32 bg-linear-to-b from-background via-background/85 to-transparent backdrop-blur-[1px]" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-linear-to-t from-background via-background/85 to-transparent backdrop-blur-[1px]" />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl px-4 pt-40 pb-24 sm:px-6 sm:pt-48 sm:pb-28 lg:overflow-visible lg:pb-36">
        <div className="text-center">
          <h1 className="mx-auto max-w-4xl font-display text-5xl leading-[0.92] font-extrabold tracking-tighter text-balance sm:text-8xl">
            Creator collabs just got smarter
          </h1>

          <p className="mx-auto mt-6 max-w-xs text-lg leading-tight text-zinc-800 sm:max-w-xl sm:text-xl">
            Inbound DMs. Auto-vetted matches. Upfront pricing. Collab turns
            Instagram into your creator pipeline.
          </p>

          <div className="mx-auto mt-9 flex max-w-sm flex-row items-stretch justify-center gap-2 sm:max-w-none sm:gap-4">
            <Link
              href={primaryHref}
              className="inline-flex h-11 min-w-0 flex-1 items-center justify-center rounded-full bg-primary px-3 font-mono text-xs font-medium tracking-wide text-primary-foreground uppercase transition-colors hover:bg-primary-hover sm:h-13 sm:flex-none sm:px-8 sm:text-sm"
            >
              {primaryLabel}
            </Link>
            <Link
              href="/pricing"
              className="inline-flex h-11 min-w-0 flex-1 items-center justify-center rounded-full bg-white/70 px-3 font-mono text-xs font-medium tracking-wide text-zinc-950 uppercase ring-1 ring-zinc-950/20 transition-colors hover:bg-white sm:h-13 sm:flex-none sm:px-8 sm:text-sm"
            >
              View plans
            </Link>
          </div>
        </div>

        <HeroVisual className="mt-12 lg:mt-16" />
      </div>
    </section>
  );
}
