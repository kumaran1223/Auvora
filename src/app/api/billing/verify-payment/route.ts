import { NextResponse } from "next/server";
import { requireActiveUser } from "@/lib/security/moderation";
import { verifyPaymentSignature, getRazorpayClient } from "@/lib/razorpay";
import { getAdminSupabaseClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  try {
    const { user, isBlocked, supabase } = await requireActiveUser();
    if (isBlocked) { return NextResponse.json({ error: "Account blocked." }, { status: 403 }); }

    if (!user) {
      return NextResponse.json(
        { error: "Unauthenticated. Please log in." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { razorpay_payment_id, razorpay_subscription_id, razorpay_signature } = body;

    if (!razorpay_payment_id || !razorpay_subscription_id || !razorpay_signature) {
      return NextResponse.json(
        { error: "Missing required payment verification fields." },
        { status: 400 }
      );
    }

    // 1. Verify HMAC SHA256 signature
    const isValid = verifyPaymentSignature({
      razorpay_payment_id,
      razorpay_subscription_id,
      razorpay_signature,
    });

    if (!isValid) {
      return NextResponse.json(
        { error: "Payment verification failed. Invalid signature." },
        { status: 400 }
      );
    }

    // 2. Verify ownership of subscription record in database
    const { data: subRecord, error: subError } = await supabase
      .from("subscriptions")
      .select("id, user_id, plan")
      .eq("razorpay_subscription_id", razorpay_subscription_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (subError || !subRecord) {
      return NextResponse.json(
        { error: "Subscription record not found or unauthorized." },
        { status: 404 }
      );
    }

    // 3. Optional: fetch current period bounds from Razorpay SDK if available
    const razorpay = getRazorpayClient();
    let currentStartISO: string | null = null;
    let currentEndISO: string | null = null;

    if (razorpay) {
      try {
        const razorpaySub = await razorpay.subscriptions.fetch(
          razorpay_subscription_id
        );
        if (razorpaySub?.current_start) {
          currentStartISO = new Date(razorpaySub.current_start * 1000).toISOString();
        }
        if (razorpaySub?.current_end) {
          currentEndISO = new Date(razorpaySub.current_end * 1000).toISOString();
        }
      } catch (err) {
        console.warn("Razorpay SDK fetch warning during verification:", err);
      }
    }

    const updateData: Record<string, unknown> = {
      status: "active",
      updated_at: new Date().toISOString(),
    };
    if (currentStartISO) updateData["current_period_start"] = currentStartISO;
    if (currentEndISO) updateData["current_period_end"] = currentEndISO;

    const adminClient = getAdminSupabaseClient();
    if (!adminClient) {
      return NextResponse.json(
        { error: "Server database configuration missing." },
        { status: 500 }
      );
    }

    // 4. Update status to 'active' (database trigger & entitlement module sync plan)
    const { error: updateError } = await adminClient
      .from("subscriptions")
      .update(updateData)
      .eq("id", subRecord.id);

    if (updateError) {
      console.error("Failed to update subscription status to active:", updateError);
      return NextResponse.json(
        { error: "Failed to activate subscription in database." },
        { status: 500 }
      );
    }

    // Explicitly sync profile plan
    await adminClient
      .from("profiles")
      .update({ plan: subRecord.plan })
      .eq("id", user.id);

    // Cancel old subscriptions safely
    const { data: oldSubs } = await adminClient
      .from("subscriptions")
      .select("id, razorpay_subscription_id")
      .eq("user_id", user.id)
      .in("status", ["active", "authenticated"])
      .neq("id", subRecord.id);

    if (oldSubs && oldSubs.length > 0) {
      for (const oldSub of oldSubs) {
        try {
          if (razorpay && oldSub.razorpay_subscription_id) {
            await razorpay.subscriptions.cancel(oldSub.razorpay_subscription_id, 0);
          }
          await adminClient
            .from("subscriptions")
            .update({ status: "cancelled", cancelled_at: new Date().toISOString() })
            .eq("id", oldSub.id);
        } catch (cancelErr) {
          console.error(`Failed to cancel old subscription ${oldSub.id} after upgrade:`, cancelErr);
        }
      }
    }

    return NextResponse.json(
      {
        success: true,
        message: "Payment verified successfully. Plan activated.",
        plan: subRecord.plan,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Verify payment error:", error);
    return NextResponse.json(
      { error: "Payment verification failed." },
      { status: 500 }
    );
  }
}
