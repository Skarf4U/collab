"use client";

import { useEffect, useRef, useState } from "react";

import type { PlanId } from "@/lib/marketing/plans";

/**
 * Immediately starts Checkout for a plan chosen before signup (carried via the
 * `?start=` param). Falls back to a visible message + the plan chooser below if
 * the redirect fails.
 */
export function AutoCheckout({ planId }: { planId: PlanId }) {
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    void (async () => {
      try {
        const res = await fetch("/api/billing/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ planId }),
        });
        const data = (await res.json()) as { url?: string; error?: string };
        if (!res.ok || !data.url) {
          setError(data.error ?? "Could not start checkout.");
          return;
        }
        window.location.href = data.url;
      } catch {
        setError("Could not start checkout.");
      }
    })();
  }, [planId]);

  return (
    <div
      className="mb-6 rounded-2xl bg-surface p-4 text-sm text-muted-foreground ring-1 ring-border"
      role="status"
    >
      {error ? (
        <span className="text-danger">{error} Choose a plan below.</span>
      ) : (
        "Taking you to checkout…"
      )}
    </div>
  );
}
