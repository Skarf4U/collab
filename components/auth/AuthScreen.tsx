import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { GoogleAuthButton } from "@/components/auth/GoogleAuthButton";
import type { GoogleIntent } from "@/lib/auth/googleIntent";

type AuthMode = "signin" | "signup";

const COPY: Record<
  GoogleIntent,
  Record<AuthMode, { alternate: { label: string; href: string } }>
> = {
  brand: {
    signin: {
      alternate: { label: "Sign up", href: "/brand/signup" },
    },
    signup: {
      alternate: { label: "Sign in", href: "/brand/signin" },
    },
  },
  creator: {
    signin: {
      alternate: { label: "Sign up", href: "/creator/signup" },
    },
    signup: {
      alternate: { label: "Sign in", href: "/creator/signin" },
    },
  },
};

const ROLE_COPY: Record<
  GoogleIntent,
  { label: string; body: string }
> = {
  brand: {
    label: "For brands",
    body: "Collab keeps inbound DMs, vetted creators, and paid campaign steps in one calm workflow.",
  },
  creator: {
    label: "For creators",
    body: "Keep your details ready, move faster on good-fit deals, and spend less time chasing threads.",
  },
};

type AuthScreenProps = {
  mode: AuthMode;
  intent: GoogleIntent;
  plan?: string;
  error?: string;
};

export function AuthScreen({ mode, intent, plan, error }: AuthScreenProps) {
  const copy = COPY[intent][mode];
  const roleCopy = ROLE_COPY[intent];
  const alternateHref =
    mode === "signup" && plan && intent === "brand"
      ? `${copy.alternate.href}?plan=${plan}`
      : copy.alternate.href;

  return (
    <div className="relative isolate flex min-h-dvh w-full flex-col overflow-hidden bg-primary text-zinc-950">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute -top-28 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-white/35 blur-3xl sm:left-24 sm:translate-x-0" />
        <div className="absolute -right-32 -bottom-40 h-96 w-96 rounded-full bg-zinc-950/15 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(9,9,11,0.16)_1px,transparent_0)] bg-size-[22px_22px] opacity-35" />
      </div>

      <div className="px-4 pt-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex h-10 items-center gap-0.5 rounded-full bg-zinc-950/10 pl-2 pr-4 text-sm font-medium text-zinc-950 ring-1 ring-zinc-950/10 transition-colors hover:bg-zinc-950/15"
        >
          <ChevronLeft aria-hidden="true" className="size-4.5" />
          Back
        </Link>
      </div>

      <main className="flex flex-1 items-center px-4 py-10 sm:px-6 lg:py-14">
        <section className="mx-auto w-full max-w-xl">
          <div className="relative overflow-hidden rounded-[2rem] bg-zinc-950/95 p-6 text-white shadow-2xl shadow-zinc-950/25 ring-1 ring-white/10 backdrop-blur sm:p-8">
            <div className="absolute top-0 right-0 h-48 w-48 translate-x-1/3 -translate-y-1/3 rounded-full bg-primary/60 blur-2xl" />

            <div className="relative">
              <p className="font-mono text-xs font-medium tracking-wide text-primary uppercase">
                {roleCopy.label}
              </p>

              <h1 className="mt-8 max-w-sm font-display text-5xl leading-[0.9] font-extrabold tracking-tighter text-balance sm:text-6xl">
                Welcome to Collab
              </h1>
              <p className="mt-5 max-w-md text-base leading-6 text-zinc-300">
                {roleCopy.body}
              </p>

              <p className="mt-6 text-sm text-zinc-400">
                {mode === "signin"
                  ? "Don't have an account?"
                  : "Already have an account?"}{" "}
                <Link
                  href={alternateHref}
                  className="font-medium text-primary underline decoration-primary/30 underline-offset-4 transition-colors hover:text-primary-hover"
                >
                  {copy.alternate.label}
                </Link>
              </p>

              {error ? (
                <p
                  className="mt-6 rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-200 ring-1 ring-red-400/20"
                  role="alert"
                >
                  {error}
                </p>
              ) : null}

              <div className="mt-8">
                <GoogleAuthButton intent={intent} mode={mode} plan={plan} />
              </div>
            </div>
          </div>

          <p className="mt-6 text-center text-xs font-medium text-zinc-950/65">
            Collab helps brands run paid creator partnerships.
          </p>
        </section>
      </main>
    </div>
  );
}
