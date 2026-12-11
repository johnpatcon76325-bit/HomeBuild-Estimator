"use client";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-4 px-4">
      <p className="text-sm font-semibold uppercase tracking-widest text-amberjob">JobLock+</p>
      <h1 className="text-2xl font-bold">This screen hit a snag.</h1>
      <p className="text-slate-300">{error.message || "Reload the takeoff and your saved jobs will still be on this phone."}</p>
      <button type="button" onClick={reset} className="min-h-tap rounded-xl bg-amberjob px-4 font-bold text-slate-950">
        Reload takeoff
      </button>
    </main>
  );
}
