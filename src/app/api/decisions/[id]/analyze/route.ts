import { NextResponse } from "next/server";
import { requireActiveUser } from "@/lib/security/moderation";
import { getAdminSupabaseClient } from "@/lib/supabase/admin";
import { getDecisionById, updateDecision } from "@/lib/db/decisions";
import { normalizeDecisionContext } from "@/lib/ai/types";
import {
  runAuvoraAnalysis,
  evaluateDecisionReadiness,
  isDailyQuotaExhaustionError,
  isTransientGeminiError,
  isAuthGeminiError,
} from "@/lib/ai/engine";
import { reserveAnalysisSlot, releaseAnalysisSlot } from "@/lib/entitlements";
import { checkAiRateLimit } from "@/lib/security/rate-limit";
import { validateDecisionContent } from "@/lib/security/decision-validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const t_total_start = performance.now();
  const t_auth_load_start = performance.now();
  
  const { id: decisionId } = await context.params;
  let reservedSlot = false;
  let reservedPlan = "free";
  let userId = "";

  try {
    // 0. Parse optional JSON request body
    let requestBody: {
      skip_clarification?: boolean;
      clarification_answers?: Record<string, string>;
    } = {};
    try {
      if (request.headers.get("content-type")?.includes("application/json")) {
        requestBody = await request.json();
      }
    } catch {
      // Body is optional
    }

    // 1. Authenticate user sequentially
    const { user, isBlocked, supabase } = await requireActiveUser();
    if (isBlocked) { return NextResponse.json({ error: "Account blocked." }, { status: 403 }); }

    if (!user) {
      console.log(`[AI LATENCY] auth-loading: ${Math.round(performance.now() - t_auth_load_start)}ms (status: failed)`);
      console.log(`[AI LATENCY] total: ${Math.round(performance.now() - t_total_start)}ms (status: failed)`);
      return NextResponse.json(
        { error: "Unauthenticated. Please log in." },
        { status: 401 }
      );
    }
    userId = user.id;

    // 2. Load decision sequentially and verify ownership
    const decision = await getDecisionById(decisionId);

    if (!decision || decision.user_id !== user.id) {
      console.log(`[AI LATENCY] auth-loading: ${Math.round(performance.now() - t_auth_load_start)}ms (status: failed)`);
      console.log(`[AI LATENCY] total: ${Math.round(performance.now() - t_total_start)}ms (status: failed)`);
      return NextResponse.json(
        { error: "Decision not found or unauthorized." },
        { status: 404 }
      );
    }
    console.log(`[AI LATENCY] auth-loading: ${Math.round(performance.now() - t_auth_load_start)}ms (status: success)`);

    // 2.5. Validate decision content quality before reserving quota or calling AI
    const contentValidation = validateDecisionContent(decision.title, decision.description);
    if (!contentValidation.valid) {
      console.log(`[AI VALIDATION FAILED] decisionId: ${decisionId}, reason: ${contentValidation.error}`);
      return NextResponse.json(
        { error: contentValidation.error || "Decision details are insufficient for analysis." },
        { status: 422 }
      );
    }

    // 3. Prevent duplicate concurrent requests if already analyzing
    if (decision.status === "analyzing") {
      console.log(`[AI LATENCY] total: ${Math.round(performance.now() - t_total_start)}ms (status: failed)`);
      return NextResponse.json(
        { error: "Decision is currently being analyzed." },
        { status: 409 }
      );
    }

    // 3.5. HTTP rate limit check (soft shield)
    const rateLimit = checkAiRateLimit(user.id);
    if (!rateLimit.allowed) {
      console.log(`[AI LATENCY] total: ${Math.round(performance.now() - t_total_start)}ms (status: rate-limited)`);
      return NextResponse.json(
        { error: "Too many AI requests. Please try again shortly." },
        { 
          status: 429,
          headers: { "Retry-After": String(rateLimit.retryAfter || 60) }
        }
      );
    }

    // 3.8. Pre-Analysis Clarification Gate:
    // If user has NOT explicitly skipped clarification and has NOT provided clarification answers,
    // evaluate decision readiness without reserving or decrementing quota.
    const hasAnswers = requestBody.clarification_answers && Object.keys(requestBody.clarification_answers).length > 0;
    const shouldCheckReadiness = !requestBody.skip_clarification && !hasAnswers;

    if (shouldCheckReadiness) {
      const initialContext = normalizeDecisionContext(decision);
      const readiness = await evaluateDecisionReadiness(initialContext);

      if (!readiness.is_ready && readiness.clarification_questions.length > 0) {
        // Return 200 with clarification_required flag WITHOUT reserving quota or changing status
        return NextResponse.json({
          clarification_required: true,
          reason: readiness.reason,
          questions: readiness.clarification_questions,
        });
      }
    }

    // Append clarification answers to the description if supplied.
    // Format answers directly under user statements without repeating the AI question text
    // as full user provenance, ensuring the provenance guard only treats the user's answers as stated facts.
    let activeDescription = decision.description;
    if (hasAnswers) {
      const answersText = Object.entries(requestBody.clarification_answers!)
        .filter(([_, ans]) => typeof ans === "string" && ans.trim().length > 0)
        .map(([_, ans]) => ans.trim())
        .join("\n\n");

      if (answersText) {
        activeDescription = `${decision.description}\n\n[Clarification Answers Provided by User]:\n${answersText}`;
      }
    }

    // 4. Reserve analysis slot (monthly quota check)
    const t_quota_res_start = performance.now();
    const reservation = await reserveAnalysisSlot(user.id);
    if (!reservation.allowed) {
      console.log(`[AI LATENCY] user-quota-reservation: ${Math.round(performance.now() - t_quota_res_start)}ms (status: failed)`);
      console.log(`[AI LATENCY] total: ${Math.round(performance.now() - t_total_start)}ms (status: failed)`);
      return NextResponse.json(
        {
          error:
            reservation.error ||
            "Monthly analysis limit reached. Please upgrade your plan.",
          limitReached: true,
          currentCount: reservation.current_count,
          limit: reservation.limit,
          plan: reservation.plan,
        },
        { status: 429 }
      );
    }
    console.log(`[AI LATENCY] user-quota-reservation: ${Math.round(performance.now() - t_quota_res_start)}ms (status: success)`);
    reservedSlot = true;
    reservedPlan = reservation.plan;

    // 5. Update status to 'analyzing'
    await updateDecision(decisionId, { status: "analyzing" });

    // 6. Normalize context & run AI analysis
    const normalizedContext = normalizeDecisionContext({
      ...decision,
      description: activeDescription,
    });
    
    // 7a. Initiate check for existing report concurrently with AI generation
    const adminClient = getAdminSupabaseClient();
    if (!adminClient) throw new Error("Missing admin client");
    
    const existingReportPromise = adminClient
      .from("decision_reports")
      .select("id")
      .eq("decision_id", decisionId)
      .eq("user_id", user.id)
      .maybeSingle();

    const reportData = await runAuvoraAnalysis(normalizedContext);

    const t_persistence_start = performance.now();
    // 7b. Resolve existing report check
    const { data: existingReport } = await existingReportPromise;

    const reportPayload = {
      decision_id: decisionId,
      user_id: user.id,
      risk_score: reportData.risk_score,
      summary: reportData.summary,
      assumptions: reportData.assumptions,
      evidence_gaps: reportData.evidence_gaps,
      blind_spots: reportData.blind_spots,
      stakeholders: reportData.stakeholders,
      consequences: {
        chains: reportData.consequences,
        risks: reportData.risks,
      },
      scenarios: reportData.scenarios,
      alternatives: reportData.alternatives,
      final_stress_test: {
        ...reportData.final_stress_test,
        kill_questions: reportData.kill_questions,
      },
    };

    let saveError = null;
    if (existingReport) {
      const { error } = await supabase
        .from("decision_reports")
        .update(reportPayload)
        .eq("id", existingReport.id);
      saveError = error;
    } else {
      const { error } = await supabase
        .from("decision_reports")
        .insert(reportPayload);
      saveError = error;
    }

    if (saveError) {
      // Rollback usage reservation & status to draft on DB save failure
      if (reservedSlot && userId) {
        await releaseAnalysisSlot(userId, reservedPlan);
        reservedSlot = false;
      }
      await updateDecision(decisionId, { status: "draft" });
      console.log(`[AI LATENCY] report-persistence: ${Math.round(performance.now() - t_persistence_start)}ms (status: failed)`);
      console.log(`[AI LATENCY] total: ${Math.round(performance.now() - t_total_start)}ms (status: failed)`);
      return NextResponse.json(
        { error: "Failed to persist analysis report." },
        { status: 500 }
      );
    }

    // 8. Mark decision status as completed
    await updateDecision(decisionId, { status: "completed" });
    console.log(`[AI LATENCY] report-persistence: ${Math.round(performance.now() - t_persistence_start)}ms (status: success)`);
    console.log(`[AI LATENCY] total: ${Math.round(performance.now() - t_total_start)}ms (status: success)`);

    
    let clientReportData = reportData;
    if (reservation.plan === "free" && !reservation.isUnlimited) {
      clientReportData = {
        ...reportData,
        blind_spots: [],
        alternatives: [],
        kill_questions: [],
        final_stress_test: reportData.final_stress_test
      };
    }

    return NextResponse.json(
      {
        success: true,
        report: clientReportData,
      },
      { status: 200 }
    );
  } catch (err: unknown) {
    console.error("[AI ANALYZE DIAGNOSTIC]", {
      name: err instanceof Error ? err.name : undefined,
      message: err instanceof Error ? err.message : String(err),
      status: typeof err === "object" && err !== null && "status" in err
        ? (err as { status?: unknown }).status
        : undefined,
    });
    if (
      err &&
      typeof err === "object" &&
      ("issues" in err || (err as { name?: string }).name === "ZodError")
    ) {
      const zodErr = err as {
        name?: string;
        issues?: Array<{ path?: (string | number)[]; code?: string; message?: string }>;
      };
      console.error("[Analysis Error] ZodValidationFailure:", {
        name: zodErr.name || "ZodError",
        issues: zodErr.issues?.map((issue) => ({
          path: issue.path,
          code: issue.code,
          message: issue.message,
        })),
      });
    } else if (err instanceof Error) {
      console.error("[Analysis Error] Exception:", {
        name: err.name,
        message: err.message,
        stack: err.stack,
      });
    } else {
      console.error("[Analysis Error] UnknownType:", {
        error: String(err),
      });
    }

    // Failure rollback: release reserved usage slot & restore decision status to 'draft'
    if (reservedSlot && userId) {
      try {
        await releaseAnalysisSlot(userId, reservedPlan);
      } catch {
        // Ignore secondary release errors
      }
    }

    try {
      await updateDecision(decisionId, { status: "draft" });
    } catch {
      // Ignore secondary rollback errors
    }

    const isGlobalQuotaExhausted = err instanceof Error && err.name === "GlobalProviderQuotaExhaustedError";
    const isGlobalGuardError = err instanceof Error && err.name === "GlobalProviderGuardError";
    const isAiExecutionFailure = err instanceof Error && err.message.includes("AI Analysis Execution Failed");
    const isDailyQuota = isDailyQuotaExhaustionError(err);
    const isTransient = isTransientGeminiError(err);
    const isAuth = isAuthGeminiError(err);
    const isTimeout =
      (err instanceof Error && (err.name === "AbortError" || err.message.toLowerCase().includes("aborted") || err.message.toLowerCase().includes("timeout")));

    let errorMessage = "AI analysis failed. Please verify configuration and try again.";
    let statusCode = 500;

    if (isGlobalQuotaExhausted || isGlobalGuardError || isDailyQuota) {
      errorMessage = "Auvora's AI analysis is temporarily unavailable due to high demand. Please try again later.";
      statusCode = 503;
    } else if (isAuth) {
      errorMessage = "AI service authentication error. Please contact support or check configuration.";
      statusCode = 502;
    } else if (isTimeout) {
      errorMessage = "The AI service timed out while processing the request. Please try again.";
      statusCode = 504;
    } else if (isTransient || isAiExecutionFailure) {
      errorMessage = "Auvora couldn't complete the evaluation right now. Please try again in a moment.";
      statusCode = 503;
    }
    console.log(`[AI LATENCY] total: ${Math.round(performance.now() - t_total_start)}ms (status: failed)`);

    return NextResponse.json(
      { error: errorMessage },
      { status: statusCode }
    );
  }
}




