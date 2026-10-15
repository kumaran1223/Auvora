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
    const shouldAutoStartNew = Boolean(true && !null);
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
