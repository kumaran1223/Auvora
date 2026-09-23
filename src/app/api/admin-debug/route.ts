import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getUserUsageSummary } from "@/lib/entitlements";
import { isAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  void request;

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json(
      { authenticated: false },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  }

  const isUserAdmin = await isAdmin(user.id);

  if (!isUserAdmin) {
    return NextResponse.json(
      {
        authenticated: true,
        auth_user_id: user.id,
        is_admin: false,
        route: "/admin",
        timestamp: new Date().toISOString(),
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("plan")
    .eq("id", user.id)
    .maybeSingle();

  const usage = await getUserUsageSummary(user.id);

  return NextResponse.json(
    {
      authenticated: true,
      auth_user_id: user.id,
      is_admin: true,
      profile_plan: profile?.plan || "free",
      entitlement_plan: usage.planName,
      route: "/admin",
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": "private, no-store",
      },
    }
  );
}
