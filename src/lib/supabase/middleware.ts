import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  const isWebhookOrCron =
    pathname === "/api/webhooks/razorpay" ||
    pathname.startsWith("/api/cron/");

  if (isWebhookOrCron) {
    return NextResponse.next({ request });
  }

  if (process.env["AUVORA_MAINTENANCE_MODE"] === "true") {
    if (pathname === "/maintenance" || pathname === "/contact") {
      return NextResponse.next({ request });
    }
    const isAllowedCustomerBillingApi =
      pathname === "/api/billing/cancel-subscription" ||
      pathname === "/api/billing/refund-request";

    if (!isAllowedCustomerBillingApi) {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json(
          { error: "Service is temporarily unavailable for scheduled maintenance." },
          { status: 503 }
        );
      }
      const maintenanceUrl = request.nextUrl.clone();
      maintenanceUrl.pathname = "/maintenance";
      maintenanceUrl.search = "";
      return NextResponse.redirect(maintenanceUrl);
    }
  }

  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl =
    process.env["NEXT_PUBLIC_SUPABASE_URL"] ||
    "https://giyahlefsqyhtewdlslc.supabase.co";
  const supabasePublishableKey =
    process.env["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"] ||
    "placeholder-publishable-key";

  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
    global: {
      fetch: (url, options) => {
        return fetch(url, { ...options, cache: "no-store" });
      },
    },
  });

  let user = null;
  try {
    // Refresh user session safely from server
    const { data } = await supabase.auth.getUser();
    user = data?.user ?? null;
  } catch {
    // If Supabase is unconfigured or unreachable, treat user as unauthenticated
    user = null;
  }

  // 0. If OAuth provider/Supabase falls back to /?code=..., forward to /auth/callback
  if (pathname === "/" && request.nextUrl.searchParams.has("code")) {
    const callbackUrl = request.nextUrl.clone();
    callbackUrl.pathname = "/auth/callback";
    return NextResponse.redirect(callbackUrl);
  }

  // 1. Protect /dashboard route: unauthenticated users redirect to /login
  if (!user && pathname.startsWith("/dashboard")) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    const redirectResponse = NextResponse.redirect(url);
    supabaseResponse.cookies.getAll().forEach((c) => {
      redirectResponse.cookies.set(c.name, c.value, c);
    });
    redirectResponse.headers.set("Cache-Control", "private, no-store");
    redirectResponse.headers.set("x-middleware-cache", "no-cache");
    redirectResponse.headers.set("Vary", "Cookie");
    return redirectResponse;
  }

  // Check account status if user is logged in
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("account_status")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.account_status === "blocked" && !pathname.startsWith("/blocked") && !pathname.startsWith("/admin")) {
      const url = request.nextUrl.clone();
      url.pathname = "/blocked";
      const redirectResponse = NextResponse.redirect(url);
      supabaseResponse.cookies.getAll().forEach((c) => {
        redirectResponse.cookies.set(c.name, c.value, c);
      });
      return redirectResponse;
    }
  }

  // 2. Authenticated users (who are not anonymous) visiting /login or /signup redirect to /dashboard
  if (user && !user.is_anonymous && (pathname.startsWith("/login") || pathname.startsWith("/signup"))) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    const redirectResponse = NextResponse.redirect(url);
    supabaseResponse.cookies.getAll().forEach((c) => {
      redirectResponse.cookies.set(c.name, c.value, c);
    });
    redirectResponse.headers.set("Cache-Control", "private, no-store");
    redirectResponse.headers.set("x-middleware-cache", "no-cache");
    redirectResponse.headers.set("Vary", "Cookie");
    return redirectResponse;
  }

  // Prevent authenticated session responses from being cached and replayed to another user.
  // This is applied to the pass-through (non-redirect) response that carries Supabase
  // session cookies, ensuring neither Vercel's CDN nor Next.js's Full Route Cache can
  // serve one user's authenticated RSC payload to a different user's request.
  supabaseResponse.headers.set("Cache-Control", "private, no-store");
  supabaseResponse.headers.set("x-middleware-cache", "no-cache");
  supabaseResponse.headers.set("Vary", "Cookie");

  return supabaseResponse;
}
