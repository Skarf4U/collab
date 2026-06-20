"use client";

import { useFormStatus } from "react-dom";
import { startGoogleAuth } from "@/app/actions/auth";
import type { GoogleIntent } from "@/lib/auth/googleIntent";

function GoogleMark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 18 18"
      className="size-[18px] shrink-0"
    >
      <path
        fill="#4285F4"
        d="M17.64 9.205c0-.639-.057-1.252-.164-1.841H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.583-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18Z"
      />
      <path
        fill="#FBBC05"
        d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332Z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58Z"
      />
    </svg>
  );
}

function GoogleSubmit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className="inline-flex h-12 w-full cursor-pointer select-none items-center justify-center gap-2.5 rounded-xl bg-white font-medium text-zinc-950 shadow-sm ring-1 ring-white/70 transition-colors duration-150 outline-none hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 disabled:cursor-not-allowed disabled:opacity-60"
    >
      <GoogleMark />
      {pending ? "Continuing…" : label}
    </button>
  );
}

export function GoogleAuthButton({
  intent,
  mode = "signin",
  plan,
}: {
  intent: GoogleIntent;
  mode?: "signin" | "signup";
  plan?: string;
}) {
  const action = startGoogleAuth.bind(null, intent, plan);
  const label =
    mode === "signup" ? "Sign up with Google" : "Sign in with Google";

  return (
    <form action={action}>
      <GoogleSubmit label={label} />
    </form>
  );
}
