import Link from "next/link";
import { siteConfig } from "@/config/site";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-background text-foreground flex flex-col justify-between p-6 md:p-12 selection:bg-secondary selection:text-secondary-foreground">
      {/* Top Header */}
      <header className="mx-auto w-full max-w-7xl flex items-center justify-between border-b border-border pb-6">
        <Link
          href="/"
          className="text-2xl font-bold tracking-tight text-foreground transition-opacity hover:opacity-90 flex items-center gap-2"
        >
          <span>{siteConfig.name}</span>
        </Link>
        <Link
          href="/dashboard"
          className="rounded-md border border-border bg-muted/30 px-3.5 py-1.5 text-sm font-medium text-foreground transition hover:bg-muted"
        >
          Dashboard
        </Link>
      </header>

      {/* Center 404 Hero */}
      <div className="mx-auto w-full max-w-xl text-center space-y-6 my-auto py-12 animate-fade-in-up">
        <div className="inline-flex items-center rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Error 404
        </div>
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-foreground">
          Decision not found.
        </h1>
        <p className="text-base text-muted-foreground leading-relaxed">
          The page or decision you are looking for doesn&apos;t exist, has been moved, or you may not have permission to view it.
        </p>

        <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/dashboard"
            className="rounded-md bg-foreground px-5 py-2.5 text-sm font-semibold text-background transition hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
          >
            Go to Dashboard
          </Link>
          <Link
            href="/"
            className="rounded-md border border-border bg-muted/30 px-5 py-2.5 text-sm font-semibold text-foreground transition hover:bg-muted focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
          >
            Back to Home
          </Link>
        </div>
      </div>

      {/* Minimal Footer */}
      <footer className="mx-auto w-full max-w-7xl border-t border-border pt-6 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} {siteConfig.name}. {siteConfig.tagline}
      </footer>
    </main>
  );
}
