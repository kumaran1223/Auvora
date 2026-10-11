import Link from "next/link";

interface LockedFeatureCardProps {
  id: string;
  title: string;
  description: string;
}

export function LockedFeatureCard({ id, title, description }: LockedFeatureCardProps) {
  return (
    <section id={id} className="scroll-mt-24 space-y-6">
      <div className="space-y-1">
        <div className="flex items-center space-x-2.5">
          <h2 className="text-2xl font-bold tracking-tight text-white">{title}</h2>
          <span className="inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-400">
            <svg
              className="mr-1 h-3 w-3"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
              />
            </svg>
            Pro
          </span>
        </div>
        <p className="text-base text-zinc-400">{description}</p>
      </div>

      <div className="relative overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/30">
        {/* Abstract Decorative Skeleton Wireframe (Zero Real Data) */}
        <div
          aria-hidden="true"
          className="select-none p-6 space-y-4 opacity-25 blur-[1px] pointer-events-none"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="rounded-lg border border-zinc-700/60 bg-zinc-800/40 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="h-3 w-16 rounded bg-zinc-700" />
                  <div className="h-3 w-10 rounded bg-zinc-700/80" />
                </div>
                <div className="h-4 w-3/4 rounded bg-zinc-600" />
                <div className="space-y-1.5 pt-1">
                  <div className="h-2.5 w-full rounded bg-zinc-700/70" />
                  <div className="h-2.5 w-5/6 rounded bg-zinc-700/50" />
                  <div className="h-2.5 w-2/3 rounded bg-zinc-700/40" />
                </div>
                <div className="h-6 w-24 rounded border border-zinc-700/50 bg-zinc-800" />
              </div>
            ))}
          </div>
        </div>

        {/* Locked Overlay with Call-to-Action */}
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/75 p-6 text-center backdrop-blur-[2px]">
          <div className="rounded-full bg-zinc-800/80 border border-zinc-700/60 p-3 shadow-inner">
            <svg
              className="h-6 w-6 text-amber-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
              />
            </svg>
          </div>

          <div className="mt-3 max-w-sm space-y-1">
            <h3 className="text-lg font-semibold text-white">Available with Pro</h3>
            <p className="text-sm text-zinc-400">
              Upgrade to reveal deeper decision risks, realistic alternatives, and critical kill questions.
            </p>
          </div>

          <Link
            href="/pricing"
            className="mt-4 inline-flex items-center rounded-md bg-white px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200 focus:outline-none focus:ring-2 focus:ring-zinc-400"
          >
            Unlock with Pro
          </Link>
        </div>
      </div>
    </section>
  );
}

