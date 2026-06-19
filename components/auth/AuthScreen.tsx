import Image from "next/image";
import Link from "next/link";
import { GoogleAuthButton } from "@/components/auth/GoogleAuthButton";
import type { GoogleIntent } from "@/lib/auth/googleIntent";

type AuthMode = "signin" | "signup";

const COPY: Record<
  GoogleIntent,
  Record<AuthMode, { title: string; alternate: { label: string; href: string } }>
> = {
  brand: {
    signin: {
      title: "Welcome to Collab",
      alternate: { label: "Sign up", href: "/brand/signup" },
    },
    signup: {
      title: "Create your brand account",
      alternate: { label: "Sign in", href: "/brand/signin" },
    },
  },
  creator: {
    signin: {
      title: "Welcome to Collab",
      alternate: { label: "Sign up", href: "/creator/signup" },
    },
    signup: {
      title: "Create your creator account",
      alternate: { label: "Sign in", href: "/creator/signin" },
    },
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
  const alternateHref =
    mode === "signup" && plan && intent === "brand"
      ? `${copy.alternate.href}?plan=${plan}`
      : copy.alternate.href;

  return (
    <div className="relative flex min-h-dvh w-full flex-col bg-zinc-950 text-white">
      <div className="px-4 pt-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-sm text-zinc-400 transition-colors hover:text-white"
        >
          <span aria-hidden="true">‹</span> Back
        </Link>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-4 pb-16 sm:px-6">
        <div className="w-full max-w-sm text-center">
          <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-zinc-900 ring-1 ring-zinc-800">
            <Image
              src="/collab-icon.svg"
              alt=""
              width={40}
              height={40}
              className="size-10"
              priority
            />
          </div>

          <h1 className="mt-8 text-3xl font-semibold tracking-tight text-white">
            {copy.title}
          </h1>

          <p className="mt-3 text-sm text-zinc-400">
            {mode === "signin" ? "Don't have an account?" : "Already have an account?"}{" "}
            <Link
              href={alternateHref}
              className="font-medium text-white transition-colors hover:text-zinc-200"
            >
              {copy.alternate.label}
            </Link>
          </p>

          {error ? (
            <p className="mt-6 text-sm text-red-400" role="alert">
              {error}
            </p>
          ) : null}

          <div className="mt-8">
            <GoogleAuthButton intent={intent} mode={mode} plan={plan} />
          </div>
        </div>
      </div>

      <p className="pb-8 text-center text-xs text-zinc-600">
        Collab helps brands run paid creator partnerships.
      </p>
    </div>
  );
}
