"use client";

import Link from "next/link";
import { UserUsageSummary } from "@/lib/entitlements/types";

interface UsageCardProps {
  usage: UserUsageSummary;
}

export function UsageCard({ usage }: UsageCardProps) {
  const { planName, monthlyLimit, usedCount, remainingCount, percentageUsed, resetDate } = usage;

  // Determine bar color based on percentage used
  let barColorClass = "bg-emerald-500";
  let badgeColorClass = "border-emerald-500/30 bg-emerald-500/10 text-emerald-400";
  if (percentageUsed >= 100) {
    barColorClass = "bg-rose-500";
    badgeColorClass = "border-rose-500/30 bg-rose-500/10 text-rose-400";
  } else if (percentageUsed >= 70) {
    barColorClass = "bg-amber-500";
    badgeColorClass = "border-amber-500/30 bg-amber-500/10 text-amber-400";
  }

  const formattedResetDate = new Date(resetDate).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="rounded-xl border border-border bg-card p-6 space-y-4 animate-fade-in-up">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center space-x-3">
            <span className="text-sm font-semibold text-foreground">Monthly AI Analyses</span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider ${badgeColorClass}`}
            >
              {planName} Plan
            </span>
          </div>
          <p className="text-base text-muted-foreground">
            Resets on {formattedResetDate}
          </p>
        </div>
        {!usage.isUnlimited && (
          <Link
            href="/pricing"
            className="inline-flex items-center justify-center rounded-md border border-border bg-transparent px-3 py-1.5 text-sm font-medium text-foreground transition-all duration-200 hover:bg-accent hover:text-accent-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background active:scale-95 motion-reduce:transition-none motion-reduce:transform-none"
          >
            {usage.plan === "business" ? "Manage Subscription" : "Upgrade Plan →"}
          </Link>
        )}
      </div>

      {usage.isUnlimited ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-emerald-400">Unlimited Analyses</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-secondary">
            <div className="h-full transition-all duration-500 bg-emerald-500" style={{ width: '100%' }} />
          </div>
        </div>
      ) : (
        <>
          {/* Progress Bar & Stats */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-muted-foreground">
                <span className="text-foreground font-bold">{usedCount}</span> of{" "}
                <span className="text-foreground font-bold">{monthlyLimit}</span> used
              </span>
              <span className="font-semibold text-muted-foreground">
                {remainingCount} remaining
              </span>
            </div>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className={`h-full transition-all duration-500 ${barColorClass}`}
                style={{ width: `${percentageUsed}%` }}
              />
            </div>
          </div>

          {percentageUsed >= 100 && (
            <div className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-3 text-sm text-rose-300 flex items-center justify-between">
              <span>You&apos;ve reached your monthly stress-test limit ({monthlyLimit}/{monthlyLimit}).</span>
              <Link href="/pricing" className="underline font-semibold ml-2 transition-colors duration-200 hover:text-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-500/50 rounded-sm motion-reduce:transition-none">
                Upgrade to Pro →
              </Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}

