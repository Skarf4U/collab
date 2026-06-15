"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";

type ManageSubscriptionButtonProps = {
  children?: React.ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "danger";
};

export function ManageSubscriptionButton({
  children = "Manage subscription",
  variant = "secondary",
}: ManageSubscriptionButtonProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function openPortal() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error ?? "Could not open the billing portal.");
        setPending(false);
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("Could not open the billing portal.");
      setPending(false);
    }
  }

  return (
    <div>
      <Button variant={variant} onClick={openPortal} disabled={pending}>
        {pending ? "Opening…" : children}
      </Button>
      {error ? (
        <p className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
