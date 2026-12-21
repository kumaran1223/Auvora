import Link from "next/link";

export const dynamic = "force-dynamic";

export default function MaintenancePage() {
  const reopenAt = process.env["AUVORA_MAINTENANCE_REOPEN_AT"]?.trim();

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12 text-foreground">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-8 sm:p-10 shadow-2xl space-y-6 text-center">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Auvora AI
          </p>
          <h1 className="text-3xl font-bold tracking-tight">
            Auvora is currently under maintenance
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Auvora is temporarily unavailable while we complete platform improvements.
          </p>
        </div>

        <div className="rounded-xl border border-border bg-secondary/40 p-4 text-sm text-muted-foreground leading-relaxed space-y-2">
          <p>
            Existing accounts and stored decision reports are not being deleted by maintenance mode.
          </p>
          <p>
            Existing subscriptions remain subject to their normal billing and renewal schedules; maintenance mode does not pause or cancel recurring Razorpay payments.
          </p>
          {reopenAt && (
            <p className="font-medium text-foreground">
              Expected reopening: {reopenAt}
            </p>
          )}
        </div>

        <div className="pt-2">
          <Link
            href="/contact"
            className="inline-flex items-center justify-center rounded-md border border-border bg-secondary px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary/80 transition"
          >
            Contact Billing &amp; Support
          </Link>
        </div>
      </div>
    </main>
  );
}
