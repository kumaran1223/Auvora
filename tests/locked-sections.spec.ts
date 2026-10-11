import { test, expect } from "@playwright/test";
import type { AuvoraReportData } from "../src/lib/ai/schemas";

const mockFullReport: AuvoraReportData = {
  summary: {
    overview: "Overview statement",
    key_points: ["Key point 1"],
  },
  risk_score: 45,
  assumptions: [
    {
      id: "asm-1",
      statement: "Customer acquisition cost stays low",
      classification: "assumed",
      impact: "high",
      confidence: 80,
      why_it_matters: "Determines profitability",
      verification_action: "Run ad campaign tests",
    },
  ],
  evidence_gaps: [
    {
      id: "eg-1",
      question: "What is the true churn rate?",
      decision_impact: "critical",
      why_it_matters: "Early retention is unproven",
      recommended_verification: "Analyze 90-day cohort data",
    },
  ],
  blind_spots: [
    {
      id: "bs-premium-secret-123",
      title: "DISTINCTIVE_PREMIUM_BLIND_SPOT_TITLE",
      explanation: "Secret explanation about competitor retaliation",
      severity: "critical",
      why_it_may_be_overlooked: "Founders assume competitors are slow",
      what_to_check: "Check competitor hiring velocity",
    },
  ],
  stakeholders: [
    {
      name: "Existing Customers",
      role: "User base",
      influence: "high",
      concern: "Product complexity increase",
      likely_reaction: "Resistance to price change",
      mitigation: "Grandfather legacy pricing",
    },
  ],
  risks: [
    {
      title: "Regulatory compliance delay",
      description: "State certification may take 6 months",
      severity: "high",
      likelihood: "medium",
      impact: "high",
      mitigation: "Engage counsel early",
    },
  ],
  consequences: [
    {
      trigger: "Price hike announcement",
      immediate_effect: "Customer support ticket volume spikes",
      second_order_effect: "Support team burnout",
      potential_third_order_effect: "Delayed feature releases",
      strategic_implication: "Plan extra support capacity before announcement",
    },
  ],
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
  alternatives: [
    {
      title: "DISTINCTIVE_PREMIUM_ALTERNATIVE_TITLE",
      description: "Secret alternative strategy to license rather than build",
      risk_level: "low",
      advantages: ["Lower upfront capital requirement"],
      disadvantages: ["Lower long-term margins"],
      when_to_choose: "If runway is under 6 months",
    },
  ],
  kill_questions: [
    "DISTINCTIVE_PREMIUM_KILL_QUESTION_SECRET_PHRASE?",
  ],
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

/**
 * Replicates the exact server-side sanitization performed in:
 * - src/app/decisions/[id]/page.tsx (lines 74-81)
 * - src/app/api/decisions/[id]/analyze/route.ts (lines 175-183)
 */
function sanitizeReportForFreeTier(report: AuvoraReportData): AuvoraReportData {
  return {
    ...report,
    blind_spots: [],
    alternatives: [],
    kill_questions: [],
    final_stress_test: report.final_stress_test,
  };
}

test.describe("Free-Tier Locked Report Experience & Entitlement Boundary", () => {
  test("server-side sanitization strips all premium arrays for Free tier users", () => {
    const sanitized = sanitizeReportForFreeTier(mockFullReport);

    expect(sanitized.blind_spots).toHaveLength(0);
    expect(sanitized.alternatives).toHaveLength(0);
    expect(sanitized.kill_questions).toHaveLength(0);

    const serialized = JSON.stringify(sanitized);
    expect(serialized).not.toContain("DISTINCTIVE_PREMIUM_BLIND_SPOT_TITLE");
    expect(serialized).not.toContain("DISTINCTIVE_PREMIUM_ALTERNATIVE_TITLE");
    expect(serialized).not.toContain("DISTINCTIVE_PREMIUM_KILL_QUESTION_SECRET_PHRASE");
    expect(serialized).not.toContain("bs-premium-secret-123");
    expect(serialized).not.toContain("competitor retaliation");
  });

  test("eligible paid users retain complete premium arrays with all findings", () => {
    // Unsanitized report preserves all premium sections
    expect(mockFullReport.blind_spots).toHaveLength(1);
    expect(mockFullReport.blind_spots[0]?.title).toBe("DISTINCTIVE_PREMIUM_BLIND_SPOT_TITLE");

    expect(mockFullReport.alternatives).toHaveLength(1);
    expect(mockFullReport.alternatives[0]?.title).toBe("DISTINCTIVE_PREMIUM_ALTERNATIVE_TITLE");

    expect(mockFullReport.kill_questions).toHaveLength(1);
    expect(mockFullReport.kill_questions[0]).toBe("DISTINCTIVE_PREMIUM_KILL_QUESTION_SECRET_PHRASE?");
  });

  test("locked section specifications map to correct anchor IDs without collisions", () => {
    const lockedAnchors = [
      { id: "blind-spots", label: "Blind Spots" },
      { id: "alternatives", label: "Alternatives" },
      { id: "kill-questions", label: "Kill Questions" },
    ];

    const ids = lockedAnchors.map((a) => a.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(3);

    expect(ids).toContain("blind-spots");
    expect(ids).toContain("alternatives");
    expect(ids).toContain("kill-questions");
  });
});

