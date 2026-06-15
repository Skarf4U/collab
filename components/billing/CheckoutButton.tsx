"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import type { PlanId } from "@/lib/marketing/plans";

type CheckoutButtonProps = {
  planId: PlanId;
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  className?: string;
  fullWidth?: boolean;
};

export function CheckoutButton({
  planId,
  children,
  variant = "primary",
  size = "md",
  className,
  fullWidth = true,
}: CheckoutButtonProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startCheckout() {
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
    <div>
      <Button
        variant={variant}
        size={size}
        onClick={startCheckout}
        disabled={pending}
        className={cn(fullWidth && "w-full", className)}
      >
        {pending ? "Redirecting…" : children}
      </Button>
      {error ? (
        <p className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
