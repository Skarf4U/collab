import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-4xl flex-col items-center justify-center px-6 text-center">
      <h1 className="font-display text-5xl leading-[0.92] font-extrabold tracking-tighter text-balance text-foreground sm:text-8xl">
        Page not found
      </h1>
      <p className="mx-auto mt-6 max-w-xs text-lg leading-tight text-muted-foreground sm:max-w-xl sm:text-xl">
        The page you&apos;re looking for doesn&apos;t exist.
      </p>
      <Link
        href="/admin/proposals"
        className="mt-9 inline-flex h-11 items-center justify-center rounded-full bg-zinc-950 px-8 font-mono text-xs font-medium tracking-wide text-white uppercase transition-colors hover:bg-zinc-800 sm:h-13 sm:text-sm"
      >
        Go to dashboard
      </Link>
    </main>
  );
}
