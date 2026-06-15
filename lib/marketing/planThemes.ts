import type { PlanId } from "@/lib/marketing/plans";

export type PlanTheme = {
  card: string;
  badge: string;
  title: string;
  tagline: string;
  price: string;
  priceSuffix: string;
  featureText: string;
  iconClassName: string;
  checkMark: string;
  cta: string;
  /** Secondary pill CTA (e.g. manage subscription) on themed cards. */
  secondaryCta: string;
};

export const PLAN_THEMES: Record<PlanId, PlanTheme> = {
  pro: {
    card: "bg-surface-muted text-zinc-950",
    badge:
      "inline-flex w-fit rounded-full bg-primary px-3 py-1 text-primary-foreground",
    title: "text-zinc-950",
    tagline: "text-muted-foreground",
    price: "text-zinc-950",
    priceSuffix: "text-muted-foreground",
    featureText: "text-zinc-700",
    iconClassName: "text-zinc-900",
    checkMark: "#ffffff",
    cta: "bg-zinc-950 text-white hover:bg-zinc-800",
    secondaryCta:
      "bg-white text-zinc-950 ring-1 ring-zinc-200 hover:bg-zinc-100",
  },
  team: {
    card: "bg-zinc-950 text-white",
    badge: "text-primary",
    title: "text-white",
    tagline: "text-zinc-400",
    price: "text-white",
    priceSuffix: "text-zinc-400",
    featureText: "text-zinc-200",
    iconClassName: "text-primary",
    checkMark: "#09090b",
    cta: "bg-white text-zinc-950 hover:bg-zinc-200",
    secondaryCta:
      "bg-zinc-800 text-white ring-1 ring-zinc-700 hover:bg-zinc-700",
  },
};

export function getPlanTheme(planId: PlanId): PlanTheme {
  return PLAN_THEMES[planId];
}

/** Status badge styles that read on each plan's themed card background. */
export const STATUS_BADGE_THEMES: Record<
  PlanId,
  Record<string, string>
> = {
  pro: {
    default: "bg-zinc-900/10 text-zinc-800",
    success: "bg-emerald-500/15 text-emerald-700",
    warning: "bg-amber-500/15 text-amber-700",
    danger: "bg-danger/15 text-danger",
    muted: "bg-zinc-900/5 text-muted-foreground",
  },
  team: {
    default: "bg-white/10 text-white",
    success: "bg-emerald-400/20 text-emerald-300",
    warning: "bg-amber-400/20 text-amber-300",
    danger: "bg-red-400/20 text-red-300",
    muted: "bg-white/10 text-zinc-400",
  },
};
