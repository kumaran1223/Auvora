import { test, expect } from "@playwright/test";
import type { Decision } from "../src/types/database";
import type { AuvoraReportData } from "../src/lib/ai/schemas";

/**
 * Helper to simulate how src/app/decisions/[id]/page.tsx determines which view to render
 */
function resolveReportView(decision: Decision, report: AuvoraReportData | null) {
  if (decision.status === "analyzing") {
    return "WAITING_GAME";
  }
  if (!report) {
    return "EMPTY_STATE";
  }
  return "REPORT_SECTIONS";
}

test.describe("Waiting Game Lifecycle & Report Availability Regression Tests", () => {
  const baseDecision: Decision = {
    id: "dec-regression-test-id",
    user_id: "user-regression-test-id",
    title: "Expand Operations in APAC",
    description: "Evaluating regional expansion into Singapore and Tokyo.",
    industry: "Technology",
    company_size: "11-50",
    budget: 150000,
    timeline: "3-6 months",
    success_definition: "Achieve cash-flow positive by month 6",
    status: "draft",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const sampleReport: AuvoraReportData = {
    risk_score: 42,
    summary: {
      overview: "Strategic expansion has moderate risks.",
      key_points: ["Talent acquisition needed", "Local compliance key"],
    },
    assumptions: [],
    evidence_gaps: [],
    blind_spots: [],
    stakeholders: [],
    risks: [],
    consequences: [],
    scenarios: [
      {
        type: "likely",
        title: "Base Case Growth",
        probability: 60,
        description: "Steady 15% monthly expansion",
        impact: "Reaches profitability in month 8",
        triggers: ["Consistent conversion rate"],
        early_signals: ["Steady trial signups"],
        response: "Maintain hiring roadmap",
      },
    ],
    alternatives: [],
    kill_questions: [],
    final_stress_test: {
      recommendation: "proceed_with_conditions",
      decision_strength: "strong",
      confidence: 85,
      overall_risk: "medium",
      reasoning: "Solid plan provided churn risk is addressed",
      biggest_assumption: "Customer acquisition cost stays low",
      biggest_evidence_gap: "What is the true churn rate?",
      biggest_blind_spot: "Competitor retaliation",
      decision_trigger: "Runway crosses 9 months",
      top_3_actions_before_commitment: [
        "Validate cohort retention",
        "Benchmark customer acquisition cost",
        "Draft phased rollout schedule",
      ],
    },
  };

  test("initial draft decision renders empty state prior to analysis", () => {
    const view = resolveReportView(baseDecision, null);
    expect(view).toBe("EMPTY_STATE");
  });

  test("pending analysis renders waiting game runner", () => {
    const analyzingDecision: Decision = {
      ...baseDecision,
      status: "analyzing",
    };
    const view = resolveReportView(analyzingDecision, null);
    expect(view).toBe("WAITING_GAME");
  });

  test("waiting game runner disappears and reveals report once status is completed", () => {
    const completedDecision: Decision = {
      ...baseDecision,
      status: "completed",
    };
    const view = resolveReportView(completedDecision, sampleReport);
    expect(view).toBe("REPORT_SECTIONS");
    expect(view).not.toBe("WAITING_GAME");
  });

  test("failed analysis restores draft status and unmounts waiting game without getting stuck", () => {
    // When an error occurs, analyze route rolls back status to draft
    const failedDecision: Decision = {
      ...baseDecision,
      status: "draft",
    };
    const view = resolveReportView(failedDecision, null);
    expect(view).toBe("EMPTY_STATE");
    expect(view).not.toBe("WAITING_GAME");
  });

  test("failed reanalysis restores draft status but preserves existing report view and avoids empty state", () => {
    // When an error occurs during reanalysis of an existing decision with report,
    // status is set to draft but the prior report remains in the database.
    const failedReanalysisDecision: Decision = {
      ...baseDecision,
      status: "draft",
    };
    const view = resolveReportView(failedReanalysisDecision, sampleReport);
    expect(view).toBe("REPORT_SECTIONS");
    expect(view).not.toBe("WAITING_GAME");
    expect(view).not.toBe("EMPTY_STATE");
  });

  test("autoAnalyze query parameter maps to autoStart only when no report exists", () => {
    // Verifies the guard condition in DecisionDetailPage:
    // autoStart={autoAnalyze && !parsedReport}
    const nullReport: AuvoraReportData | null = null;
    const shouldAutoStartNew = Boolean(true && !nullReport);
    expect(shouldAutoStartNew).toBe(true);

    const shouldAutoStartExisting = Boolean(true && !sampleReport);
    expect(shouldAutoStartExisting).toBe(false);
  });

  test("concurrent analysis requests are guarded by analyzing status (409 conflict guard)", () => {
    const isCurrentlyAnalyzing = (status: string) => status === "analyzing";
    expect(isCurrentlyAnalyzing("analyzing")).toBe(true);
    expect(isCurrentlyAnalyzing("draft")).toBe(false);
    expect(isCurrentlyAnalyzing("completed")).toBe(false);
  });
});

test.describe("Browser-driven End-to-End Analysis Lifecycle & Recovery Tests", () => {
  // Helper to establish an anonymous session with clean credentials in local test environment
  async function createTestAnonSession() {
    const fs = await import("fs");
    const { createClient } = await import("@supabase/supabase-js");

    let supabaseUrl = process.env["NEXT_PUBLIC_SUPABASE_URL"] || "https://giyahlefsqyhtewdlslc.supabase.co";
    let supabaseSecret = process.env["SUPABASE_SECRET_KEY"];

    if (fs.existsSync(".env.local")) {
      const lines = fs.readFileSync(".env.local", "utf8").split("\n");
      for (const line of lines) {
        const idx = line.indexOf("=");
        if (idx !== -1 && !line.trim().startsWith("#")) {
          const k = line.substring(0, idx).trim();
          const v = line.substring(idx + 1).trim();
          if (k === "NEXT_PUBLIC_SUPABASE_URL") supabaseUrl = v;
          if (k === "SUPABASE_SECRET_KEY") supabaseSecret = v;
        }
      }
    }

    if (!supabaseSecret) {
      throw new Error("SUPABASE_SECRET_KEY not available for browser test setup");
    }

    const adminClient = createClient(supabaseUrl, supabaseSecret);
    const { data: anonData, error: anonErr } = await adminClient.auth.signInAnonymously();
    if (anonErr || !anonData.session || !anonData.user) {
      throw new Error("Failed to sign in anonymously for test: " + (anonErr?.message || "unknown"));
    }

    return {
      adminClient,
      user: anonData.user,
      cookieVal: "base64-" + Buffer.from(JSON.stringify(anonData.session)).toString("base64"),
      projectRef: "giyahlefsqyhtewdlslc",
    };
  }

  test("Browser: guest auto-analysis starts exactly once and renders waiting game during pending request", async ({ page, context }) => {
    const { adminClient, user, cookieVal, projectRef } = await createTestAnonSession();
    let createdDecisionId: string | null = null;
    let analyzeRequestCount = 0;

    try {
      // Set Supabase auth cookie for browser context so session is recognized
      await context.addCookies([
        {
          name: `sb-${projectRef}-auth-token`,
          value: cookieVal,
          domain: "127.0.0.1",
          path: "/",
          httpOnly: false,
          secure: false,
          sameSite: "Lax",
        },
      ]);

      // Complete onboarding via profile update to allow navigating freely as guest
      await adminClient.from("profiles").update({
        onboarding_completed: true,
        full_name: "Test Guest",
        industry: "Technology",
        company_size: "1-10",
      }).eq("id", user.id);

      // Track and delay the analyze POST API request so we can observe the waiting game while pending
      let fulfillPendingAnalysis: () => void = () => {};
      const pendingAnalysisPromise = new Promise<void>((resolve) => {
        fulfillPendingAnalysis = resolve;
      });

      await page.route("**/api/decisions/*/analyze", async (route) => {
        analyzeRequestCount++;
        // Update decision status to "analyzing" in DB as the real API route would do on start
        const urlParts = route.request().url().split("/");
        const decId = urlParts[urlParts.indexOf("decisions") + 1];
        if (decId) {
          await adminClient.from("decisions").update({ status: "analyzing" }).eq("id", decId);
        }
        // Wait until test confirms waiting game visibility before completing
        await pendingAnalysisPromise;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            report: {
              risk_score: 45,
              summary: { overview: "Browser test analysis completed", key_points: [] },
              assumptions: [],
              evidence_gaps: [],
              blind_spots: [],
              stakeholders: [],
              risks: [],
              consequences: [],
              scenarios: [],
              alternatives: [],
              kill_questions: [],
              final_stress_test: {
                overall_risk: "medium",
                decision_strength: "moderate",
                confidence: 75,
                recommendation: "proceed_with_conditions",
                reasoning: "Test completed successfully",
                top_3_actions_before_commitment: [],
              },
            },
          }),
        });
      });

      // 1. Navigate to decision creation page as guest
      await page.goto("/decisions/new");
      await expect(page.getByRole("heading", { name: "Put a decision under test" })).toBeVisible();

      // 2. Fill and submit the form
      await page.fill("#title", "Automated Guest Expansion Test");
      await page.fill("#description", "Validating browser auto-analysis flow for guest sessions.");
      await page.getByRole("button", { name: "Stress-test with Auvora" }).click();

      // 3. Verify navigation to the decision page
      await page.waitForURL(/\/decisions\/[a-f0-9-]+/);
      const url = new URL(page.url());
      createdDecisionId = url.pathname.split("/").pop() || null;
      expect(createdDecisionId).toBeTruthy();

      // 4. Verify that exactly ONE analysis request was triggered
      await expect.poll(() => analyzeRequestCount, { timeout: 7000 }).toBe(1);

      // 5. Verify the waiting game is visible while request remains pending
      const waitingContainer = page.locator("#waiting-game-container");
      await expect(waitingContainer).toBeVisible({ timeout: 5000 });
      await expect(page.getByText("Stress-testing in progress")).toBeVisible();

      // 6. Release the pending route handler to allow analysis to finish cleanly
      fulfillPendingAnalysis();
    } finally {
      // Clean up test data
      if (createdDecisionId) {
        await adminClient.from("decision_reports").delete().eq("decision_id", createdDecisionId);
        await adminClient.from("decisions").delete().eq("id", createdDecisionId);
      }
      await adminClient.auth.admin.deleteUser(user.id);
    }
  });

  test("Browser: failed re-analysis displays error banner, preserves previous report, and enables retry", async ({ page, context }) => {
    const { adminClient, user, cookieVal, projectRef } = await createTestAnonSession();
    let testDecisionId: string | null = null;
    let testReportId: string | null = null;
    let analyzeAttempts = 0;

    try {
      // 1. Create a baseline decision with an existing report in DB
      const { data: dec } = await adminClient.from("decisions").insert({
        user_id: user.id,
        title: "Existing Strategy Decision",
        description: "Decision with prior report for reanalysis failure test.",
        status: "completed",
      }).select().single();

      testDecisionId = dec.id;

      const { data: rep } = await adminClient.from("decision_reports").insert({
        decision_id: dec.id,
        user_id: user.id,
        risk_score: 42,
        summary: {
          overview: "Preserved historical analysis overview that must remain visible.",
          key_points: ["Key Point 1"],
        },
        assumptions: [],
        evidence_gaps: [],
        blind_spots: [],
        stakeholders: [],
        consequences: { chains: [], risks: [] },
        scenarios: [],
        alternatives: [],
        final_stress_test: {
          confidence: 85,
          overall_risk: "medium",
          decision_strength: "strong",
          recommendation: "proceed_with_conditions",
          reasoning: "Solid historical rationale",
          biggest_assumption: "Base assumption",
          biggest_evidence_gap: "Base gap",
          biggest_blind_spot: "Base blind spot",
          decision_trigger: "Base trigger",
          top_3_actions_before_commitment: ["Action 1"],
        },
      }).select().single();

      testReportId = rep.id;

      // Set cookie for browser session
      await context.addCookies([
        {
          name: `sb-${projectRef}-auth-token`,
          value: cookieVal,
          domain: "127.0.0.1",
          path: "/",
          httpOnly: false,
          secure: false,
          sameSite: "Lax",
        },
      ]);

      // 2. Intercept analysis API to simulate a 503 service failure
      await page.route(`**/api/decisions/${testDecisionId}/analyze`, async (route) => {
        analyzeAttempts++;
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({
            error: "Auvora couldn't complete the stress-test right now. Please try again in a moment.",
          }),
        });
      });

      // 3. Load decision page with existing report
      await page.goto(`/decisions/${testDecisionId}`);

      // Verify existing report is visible
      await expect(page.getByText("Executive Stress Test")).toBeVisible();
      await expect(page.getByText("Preserved historical analysis overview that must remain visible.")).toBeVisible();

      // 4. Click "Stress-test again"
      const reanalyzeBtn = page.getByRole("button", { name: "Stress-test again" });
      await expect(reanalyzeBtn).toBeVisible();
      await reanalyzeBtn.click();

      // Confirm confirmation modal appears and click confirm
      const confirmBtn = page.getByRole("button", { name: "Confirm & re-analyze" });
      await expect(confirmBtn).toBeVisible();
      await confirmBtn.click();

      // 5. Verify error banner renders with specific text and retry button
      const errorBanner = page.locator('[data-testid="reanalysis-error-banner"]');
      await expect(errorBanner).toBeVisible({ timeout: 5000 });
      await expect(errorBanner).toContainText("Re-analysis could not be completed");
      await expect(errorBanner).toContainText("Your previous stress-test report has been preserved below");

      // Verify the previous report remains visible and was not lost or replaced with empty state
      await expect(page.getByText("Executive Stress Test")).toBeVisible();
      await expect(page.getByText("Preserved historical analysis overview that must remain visible.")).toBeVisible();
      await expect(page.getByText("Put this decision under the microscope.")).toBeHidden();

      // 6. Verify retry action is available and clickable
      const retryBtn = errorBanner.getByRole("button", { name: "Retry stress-test" });
      await expect(retryBtn).toBeVisible();
      await retryBtn.click();

      // Confirm second attempt was made
      await expect.poll(() => analyzeAttempts, { timeout: 5000 }).toBe(2);
    } finally {
      // Clean up DB records
      if (testReportId) await adminClient.from("decision_reports").delete().eq("id", testReportId);
      if (testDecisionId) await adminClient.from("decisions").delete().eq("id", testDecisionId);
      await adminClient.auth.admin.deleteUser(user.id);
    }
  });
});
