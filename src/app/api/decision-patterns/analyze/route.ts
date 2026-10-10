import { NextResponse } from "next/server";
import { requireActiveUser } from "@/lib/security/moderation";
import {
  getHistoricalDecisionEvidence,
  getLatestPatternReport,
  savePatternReport,
  validateAndCanonicalizePatternReport,
} from "@/lib/db/decision-patterns";
import { normalizePatternInput } from "@/lib/ai/types";
import { runAuvoraPatternAnalysis } from "@/lib/ai/engine";
import { reserveAnalysisSlot, releaseAnalysisSlot, getUserUsageSummary } from "@/lib/entitlements";
import { checkAiRateLimit } from "@/lib/security/rate-limit";

export async function POST() {
  let reservedSlot = false;
  let reservedPlan = "free";
  let userId = "";

  try {
    // 1. Authenticate using Supabase SSR authentication
    const { user, isBlocked } = await requireActiveUser();
    if (isBlocked) { return NextResponse.json({ error: "Account blocked." }, { status: 403 }); }

    // 2. Handle unauthenticated request -> 401
    if (!user) {
      return NextResponse.json(
        { error: "Unauthenticated. Please log in." },
        { status: 401 }
      );
    }
    userId = user.id;

    // 2.5. Enforce Pro/Business entitlement for Decision Patterns
    const usage = await getUserUsageSummary(user.id);
    if (usage.plan === "free" && !usage.isUnlimited) {
      return NextResponse.json(
        { error: "Decision Pattern Analysis is available on Pro and Business plans." },
        { status: 403 }
      );
    }

    // 3. Retrieve historical decision evidence
    const historyResult = await getHistoricalDecisionEvidence();

    // 4. Require minimum 3 completed decisions with recorded outcomes -> 422
    if (
      historyResult.status === "insufficient_history" ||
      historyResult.eligibleDecisionCount < 3
    ) {
      return NextResponse.json(
        {
          error:
            "Insufficient decision history for pattern analysis. At least 3 decisions with recorded outcomes are required.",
          eligibleDecisionCount: historyResult.eligibleDecisionCount,
          minimumRequired: 3,
        },
        { status: 422 }
      );
    }

    // 4.2 Determine the most recent update across all eligible history records
    let maxHistoryUpdatedAt = 0;
    for (const record of historyResult.decisions) {
      const decisionTime = new Date(record.decision.updated_at).getTime();
      const outcomeTime = new Date(record.outcome.updated_at).getTime();
      const replayTime = record.replay?.updated_at ? new Date(record.replay.updated_at).getTime() : 0;

      maxHistoryUpdatedAt = Math.max(maxHistoryUpdatedAt, decisionTime, outcomeTime, replayTime);
    }

    // 4.3 Check for existing valid pattern report to prevent duplicate AI generations and quota exhaustion
    const existingReport = await getLatestPatternReport(user.id);
    if (existingReport) {
      const reportTime = new Date(existingReport.updated_at).getTime();
      if (reportTime > maxHistoryUpdatedAt) {
        return NextResponse.json(
          {
            success: true,
            message: "Cached decision pattern report retrieved successfully.",
            report: existingReport,
            cached: true,
          },
          { status: 200 }
        );
      }
    }

    // 4.5. HTTP rate limit check (soft shield)
    const rateLimit = checkAiRateLimit(user.id);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Too many AI requests. Please try again shortly." },
        {
          status: 429,
          headers: { "Retry-After": String(rateLimit.retryAfter || 60) }
        }
      );
    }

    // 5. Reserve monthly decision-analysis quota slot ONLY after history check passes
    const reservation = await reserveAnalysisSlot(user.id);
    if (!reservation.allowed) {
      return NextResponse.json(
        {
          error:
            reservation.error ||
            "Monthly analysis limit reached. Please upgrade your plan to analyze decision patterns.",
          limitReached: true,
          currentCount: reservation.current_count,
          limit: reservation.limit,
          plan: reservation.plan,
        },
        { status: 429 }
      );
    }
    reservedSlot = true;
    reservedPlan = reservation.plan;

    // 6. Normalize pattern input dataset
    const normalizedInput = normalizePatternInput(historyResult.decisions);

    // 7. Run exactly ONE OpenAI pattern analysis request
    const aiReport = await runAuvoraPatternAnalysis(normalizedInput);

    // 8. Validate & canonicalize AI output against server evidence ground truth
    const canonicalReport = validateAndCanonicalizePatternReport(
      aiReport,
      historyResult.decisions
    );

    // 9. Persist structured pattern report (upsert per user)
    let savedReport = null;
    let saveError = null;

    try {
      savedReport = await savePatternReport(
        user.id,
        historyResult.eligibleDecisionCount,
        canonicalReport
      );
    } catch (err) {
      saveError = err;
    }

    // 10. If persistence fails -> release reserved quota slot
    if (saveError || !savedReport) {
      if (reservedSlot && userId) {
        await releaseAnalysisSlot(userId, reservedPlan);
        reservedSlot = false;
      }
      return NextResponse.json(
        { error: "Failed to persist decision pattern report." },
        { status: 500 }
      );
    }

    // 11. Return pattern report response
    return NextResponse.json(
      {
        success: true,
        message: "Decision pattern analysis generated successfully.",
        report: savedReport,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Pattern Analysis API error:", error);

    // 12. If AI execution or setup fails -> release reserved slot
    if (reservedSlot && userId) {
      try {
        await releaseAnalysisSlot(userId, reservedPlan);
      } catch {
        // Ignore secondary release errors
      }
    }

    const isGlobalQuotaExhausted = error instanceof Error && error.name === "GlobalProviderQuotaExhaustedError";
    const isGlobalGuardError = error instanceof Error && error.name === "GlobalProviderGuardError";

    let errorMessage = error instanceof Error ? error.message : "Failed to generate decision pattern report. Please try again.";
    let statusCode = 500;

    if (isGlobalQuotaExhausted || isGlobalGuardError) {
      errorMessage = "Auvora's AI analysis is temporarily unavailable. Please try again later.";
      statusCode = 503;
    }

    return NextResponse.json(
      { error: errorMessage },
      { status: statusCode }
    );
  }
}


