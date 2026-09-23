export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getUserUsageSummary } from "@/lib/entitlements";
import { AdminShell } from "@/components/admin/admin-shell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const isAuthorized = await isAdmin();

  if (!isAuthorized) {
    redirect("/dashboard");
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();

  const userId = data?.user?.id ?? "none";
  let profilePlan = "unknown";
  let entitlementPlan = "unknown";

  if (data?.user?.id) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("plan")
      .eq("id", data.user.id)
      .maybeSingle();
    profilePlan = profile?.plan || "free";
    const usage = await getUserUsageSummary(data.user.id);
    entitlementPlan = usage.planName;
  }

  console.log(`[ADMIN_TRACE]
user_id=${userId}
is_admin=${isAuthorized}
profile_plan=${profilePlan}
entitlement_plan=${entitlementPlan}
timestamp=${new Date().toISOString()}`);

  return (
    <AdminShell email={data?.user?.email}>
      {children}
    </AdminShell>
  );
}

