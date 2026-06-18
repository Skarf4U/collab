"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/Button";

export function AcceptInvitationClient({ token }: { token: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/team/invitations/accept", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not accept invite.");
      return;
    }
    router.push("/admin/proposals");
    router.refresh();
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <div className="rounded-3xl border border-border bg-surface p-7 shadow-sm">
        <p className="font-mono text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Team invite
        </p>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
          Join this Collab workspace
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Sign in with the invited brand email, then accept to join the team.
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Button onClick={accept} disabled={busy || !token}>
            {busy ? "Accepting…" : "Accept invite"}
          </Button>
          <Link
            href="/brand/signin"
            className="inline-flex h-11 items-center justify-center rounded-lg bg-surface px-4 text-sm font-medium text-foreground ring-1 ring-border-strong transition-colors hover:bg-surface-muted"
          >
            Sign in
          </Link>
        </div>

        {error ? (
          <p className="mt-4 rounded-xl bg-danger/10 p-3 text-sm text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
