import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getUserUsageSummary } from "@/lib/entitlements";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json(
      { authenticated: false },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
        status: 401,
      }
    );
  }

  try {
    const usage = await getUserUsageSummary(user.id);

    return NextResponse.json(
      {
        authenticated: true,
        plan: usage.plan,
        usage_used: usage.usedCount,
        usage_remaining: usage.remainingCount,
        analysis_limit: usage.monthlyLimit,
        reset_date: usage.resetDate,
        is_unlimited: usage.isUnlimited,
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch usage data." },
      { status: 500 }
    );
  }
}
