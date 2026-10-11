import { test, expect } from "@playwright/test";
import { normalizePercentage, formatPercentage } from "../src/lib/utils";
import { parseDecisionReportData } from "../src/lib/db/decisions";
import { AuvoraReportSchema } from "../src/lib/ai/schemas";

test.describe("Probability and Confidence Normalization", () => {
  test("normalizes legacy decimal fractions strictly between 0 and 1", () => {
    expect(normalizePercentage(0.15)).toBe(15);
    expect(normalizePercentage(0.6)).toBe(60);
    expect(normalizePercentage(0.85)).toBe(85);
    expect(normalizePercentage(0.05)).toBe(5);
    expect(normalizePercentage(0.99)).toBe(99);
  });

  test("normalizes canonical integer percentages", () => {
    expect(normalizePercentage(15)).toBe(15);
    expect(normalizePercentage(60)).toBe(60);
    expect(normalizePercentage(85)).toBe(85);
  });

  test("disambiguates boundary values 0, 1, and 100", () => {
    expect(normalizePercentage(0)).toBe(0);
    expect(normalizePercentage(1)).toBe(1); // 1% risk preserved, not inflated to 100%
    expect(normalizePercentage(100)).toBe(100);
  });

  test("handles negative values, overflow, null, undefined, and NaN gracefully", () => {
    expect(normalizePercentage(-5)).toBe(0);
    expect(normalizePercentage(150)).toBe(100);
    expect(normalizePercentage(null)).toBe(0);
    expect(normalizePercentage(undefined)).toBe(0);
    expect(normalizePercentage(Number.NaN)).toBe(0);
  });

  test("formats percentages with '%' symbol consistently across scales", () => {
    expect(formatPercentage(0.15)).toBe("15%");
    expect(formatPercentage(0.6)).toBe("60%");
    expect(formatPercentage(0.85)).toBe("85%");
    expect(formatPercentage(15)).toBe("15%");
    expect(formatPercentage(60)).toBe("60%");
    expect(formatPercentage(0)).toBe("0%");
    expect(formatPercentage(1)).toBe("1%");
    expect(formatPercentage(100)).toBe("100%");
    expect(formatPercentage(null)).toBe("0%");
  });

  test("correctly evaluates low-confidence threshold (< 60%) for both decimal and integer representations", () => {
    // Before fix: 0.85 < 60 was true (erroneously flagged high-confidence items)
    expect(normalizePercentage(0.15) < 60).toBe(true);
    expect(normalizePercentage(0.85) < 60).toBe(false);
    expect(normalizePercentage(15) < 60).toBe(true);
    expect(normalizePercentage(85) < 60).toBe(false);
    expect(normalizePercentage(60) < 60).toBe(false);
    expect(normalizePercentage(59) < 60).toBe(true);
  });

  test("parseDecisionReportData normalizes legacy decimal reports from DB", () => {
    const rawLegacyReport = {
      summary: {
        title: "Test Legacy Decision",
        overview: "Overview text",
        core_recommendation: "proceed",
      },
      assumptions: [
        {
          id: "asm-1",
          statement: "High confidence assumption",
          classification: "assumed",
          impact: "high",
          confidence: 0.85,
          why_it_matters: "Matters",
          verification_action: "Check",
        },
        {
          id: "asm-2",
          statement: "Low confidence assumption",
          classification: "unknown",
          impact: "critical",
          confidence: 0.15,
          why_it_matters: "Risky",
          verification_action: "Verify",
        },
      ],
      scenarios: [
        {
          type: "best",
          title: "Best Case",
          probability: 0.2,
          description: "Desc",
          impact: "Good",
          triggers: [],
          early_signals: [],
          response: "Resp",
        },
        {
          type: "likely",
          title: "Likely Case",
          probability: 0.6,
          description: "Desc",
          impact: "Moderate",
          triggers: [],
          early_signals: [],
          response: "Resp",
        },
        {
          type: "worst",
          title: "Worst Case",
          probability: 0.2,
          description: "Desc",
          impact: "Bad",
          triggers: [],
          early_signals: [],
          response: "Resp",
        },
      ],
      evidence_gaps: [],
      blind_spots: [],
      stakeholders: [],
      risks: [],
      consequences: [],
      alternatives: [],
      kill_questions: [],
      final_stress_test: {
        recommendation: "proceed",
        decision_strength: "moderate",
        confidence: 0.75,
        overall_risk: "medium",
        reasoning: "Reasoning",
        biggest_assumption: "None",
        biggest_evidence_gap: "None",
        biggest_blind_spot: "None",
        decision_trigger: "Trigger",
        top_3_actions_before_commitment: [],
      },
    };

    const parsed = parseDecisionReportData(rawLegacyReport as any);
    expect(parsed).not.toBeNull();
    expect(parsed).toBeDefined();
    if (!parsed) return;

    expect(parsed.assumptions[0]?.confidence).toBe(85);
    expect(parsed.assumptions[1]?.confidence).toBe(15);
    expect(parsed.scenarios[0]?.probability).toBe(20);
    expect(parsed.scenarios[1]?.probability).toBe(60);
    expect(parsed.scenarios[2]?.probability).toBe(20);
    expect(parsed.final_stress_test.confidence).toBe(75);

    // Schema validation succeeds on the normalized report
    const schemaValidation = AuvoraReportSchema.safeParse(parsed);
    expect(schemaValidation.success).toBe(true);
  });
});
