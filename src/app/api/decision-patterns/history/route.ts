import { NextResponse } from "next/server";
import { requireActiveUser } from "@/lib/security/moderation";
import { getHistoricalDecisionEvidence } from "@/lib/db/decision-patterns";

export async function GET() {
  try {
    const { user, isBlocked } = await requireActiveUser();
    if (isBlocked) { return NextResponse.json({ error: "Account blocked." }, { status: 403 }); }

    if (!user) {
      return NextResponse.json(
        { error: "Unauthenticated. Please log in." },
        { status: 401 }
      );
    }

    console.log(`[AUTH_TRACE] route=/api/decision-patterns/history user_id=${user.id} timestamp=${new Date().toISOString()}`);

    const historyResult = await getHistoricalDecisionEvidence();

    return NextResponse.json(historyResult, { status: 200 });
  } catch (error) {
    console.error("Historical evidence aggregation error:", error);
    return NextResponse.json(
      { error: "Failed to retrieve historical decision evidence." },
      { status: 500 }
    );
  }
}

