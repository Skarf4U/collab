"use client";

import Link from "next/link";
import { useState } from "react";

import { cn } from "@/lib/cn";
import type { PlanId } from "@/lib/marketing/plans";

export type PlanCta =
  | { kind: "link"; href: string; label: string }
  | { kind: "checkout"; planId: PlanId; label: string }
  | { kind: "current"; label: string };

export function PricingPlanCta({
  cta,
  className,
}: {
  cta: PlanCta;
  className?: string;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (cta.kind === "link") {
    return (
      <Link href={cta.href} className={className}>
        {cta.label}
      </Link>
    );
  }

  if (cta.kind === "current") {
    return (
      <span
        aria-disabled="true"
        className={cn(className, "cursor-default opacity-60")}
      >
        {cta.label}
      </span>
    );
  }

  async function startCheckout(planId: PlanId) {
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error ?? "Could not start checkout. Try again.");
        setPending(false);
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("Could not start checkout. Try again.");
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => startCheckout(cta.planId)}
        disabled={pending}
        className={cn(className, "disabled:opacity-60")}
      >
        {pending ? "Redirecting…" : cta.label}
      </button>
      {error ? (
        <p className="mt-2 text-center text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
}
