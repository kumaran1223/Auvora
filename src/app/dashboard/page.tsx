export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getUserDecisionsWithMeta } from "@/lib/db/decisions";
import { getUserUsageSummary } from "@/lib/entitlements";
import { ProfileDropdown } from "@/components/auth/profile-dropdown";
import { UsageCard } from "@/components/dashboard/usage-card";
import { DecisionHistory } from "@/components/dashboard/decision-history";
import { isAdmin } from "@/lib/supabase/admin";
import { DeleteAccountModal } from "@/components/auth/delete-account-modal";

export default async function DashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Recover onboarding data if user confirmed email on a new device
  if (user.user_metadata?.['onboarding']) {
    const { data: profile } = await supabase.from('profiles').select('onboarding_completed').eq('id', user.id).single();
    if (profile && !profile.onboarding_completed) {
      const o = user.user_metadata['onboarding'];
      const formData = new FormData();
      formData.append("goals", JSON.stringify(o.goals || []));
      formData.append("priorities", JSON.stringify(o.priorities || []));
      if (o.full_name) formData.append("full_name", o.full_name);
      if (o.company_name) formData.append("company_name", o.company_name);
      if (o.industry) formData.append("industry", o.industry);
      if (o.company_size) formData.append("company_size", o.company_size);
      if (o.discovery_source) formData.append("discovery_source", o.discovery_source);
      if (o.upgrade_interest) formData.append("upgrade_interest", o.upgrade_interest);
      
      const { saveOnboardingAction } = await import("@/app/onboarding/actions");
      const result = await saveOnboardingAction(formData);
      
      if (result && !result.error) {
        await supabase.auth.updateUser({ data: { onboarding: null } });
      } else {
        console.error("Dashboard recovery failed:", result?.error);
      }
    } else if (profile?.onboarding_completed) {
      // Clean up orphaned metadata safely
      await supabase.auth.updateUser({ data: { onboarding: null } });
    }
  }

  const [allDecisions, usage, isUserAdmin] = await Promise.all([
    getUserDecisionsWithMeta(),
    getUserUsageSummary(user.id),
    isAdmin(),
  ]);

  console.log(`[AUTH_TRACE] route=/dashboard user_id=${user.id} plan=${usage.planName} timestamp=${new Date().toISOString()}`);

  console.log(`[ENTITLEMENT_TRACE]
user_id=${user.id}
profile_plan=${usage.planName}
is_admin=${isUserAdmin}
entitlement_plan=${usage.plan}
analysis_limit=${usage.monthlyLimit}
usage_used=${usage.usedCount}
usage_remaining=${usage.remainingCount}`);

  // Metrics calculations
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  const currentMonthDecisions = allDecisions.filter((d) => {
    const dDate = new Date(d.created_at);
    return dDate.getFullYear() === currentYear && dDate.getMonth() === currentMonth;
  });

  const decisionsThisMonth = currentMonthDecisions.length;
  const completedDecisions = allDecisions.filter((d) => d.status === "completed").length;
  const needingReview = allDecisions.filter((d) => d.status === "draft").length;

  return (
    <main 
      className="min-h-screen bg-background text-foreground p-6 md:p-12"
      data-diagnostic-render-time={Date.now()}
      data-diagnostic-plan={usage.planName}
    >
      <div className="mx-auto max-w-7xl space-y-8 animate-fade-in-up">
        {/* Header */}
        <header className="flex items-start justify-between border-b border-border pb-6 sm:items-center">
          <div className="space-y-1 pr-4">
            <Link href="/" className="inline-block hover:opacity-80 transition-opacity">
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Auvora</h1>
            </Link>
            <p className="text-xs font-medium text-muted-foreground sm:text-sm">
              Think it through. Before reality does.
            </p>
          </div>
          <div className="flex shrink-0 items-center">
            <ProfileDropdown email={user.email} isAdmin={isUserAdmin} />
          </div>
        </header>

        {/* Dashboard Actions Bar */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-foreground">Decision Intelligence Dashboard</h2>
            <p className="text-sm text-muted-foreground">Stress-test choices, surface risks, and track outcomes.</p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <Link
              href="/dashboard/patterns"
              className="inline-flex items-center justify-center rounded-md border border-border bg-transparent px-4 py-2 text-sm font-semibold text-foreground transition-all duration-200 hover:bg-accent hover:text-accent-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background active:scale-95 motion-reduce:transition-none motion-reduce:transform-none"
            >
              Decision Patterns
            </Link>
            <Link
              href="/decisions/new"
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-all duration-200 hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background active:scale-95 motion-reduce:transition-none motion-reduce:transform-none"
            >
              + New Decision
            </Link>
          </div>
        </div>

        {/* Usage Entitlements Summary Card */}
        <UsageCard usage={usage} />

        {/* Summary Metrics Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-5 space-y-1">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Decisions this month
            </span>
            <div className="text-3xl font-bold text-foreground">{decisionsThisMonth}</div>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 space-y-1">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Completed decisions
            </span>
            <div className="text-3xl font-bold text-foreground">{completedDecisions}</div>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 space-y-1">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Needing review (Draft)
            </span>
            <div className="text-3xl font-bold text-foreground">{needingReview}</div>
          </div>
        </div>

        {/* Decision History Section */}
        <div className="space-y-4 pt-4 border-t border-border">
          <h3 className="text-base font-semibold text-foreground">Decision History & Outcomes</h3>
          <DecisionHistory decisions={allDecisions} />
        </div>

        {/* Account Settings / Danger Zone */}
        <div className="space-y-4 pt-8 border-t border-border">
          <h3 className="text-base font-semibold text-red-500">Account & Data Settings</h3>
          <div className="rounded-xl border border-red-900/30 bg-red-950/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 max-w-2xl">
              <h4 className="text-sm font-semibold text-foreground">Request Account & Data Deletion</h4>
              <p className="text-sm text-muted-foreground leading-relaxed">
                You can request the permanent deletion of your Auvora account and all associated decision data. Deletion requests are processed by our support team. Please note that this action is strictly irreversible.
              </p>
            </div>
            <DeleteAccountModal />
          </div>
        </div>
      </div>
    </main>
  );
}
