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

  test.describe("Conservative Claim-Provenance Guard", () => {
    // Dynamic import to test normalizeReportMetrics logic directly
    const { normalizeReportMetrics } = require("../src/lib/ai/engine");

    const baseReport = {
      summary: {
        overview: "Strategic analysis summary",
        key_points: ["Key point 1"],
      },
      risk_score: 45,
      assumptions: [],
      evidence_gaps: [],
      blind_spots: [],
      stakeholders: [],
      risks: [],
      consequences: [],
      scenarios: [
        {
          type: "best",
          title: "Best Case",
          description: "Best",
          probability: 20,
          impact: "High",
          triggers: [],
          early_signals: [],
          response: "Scale",
        },
        {
          type: "likely",
          title: "Most Likely",
          description: "Likely",
          probability: 60,
          impact: "Medium",
          triggers: [],
          early_signals: [],
          response: "Execute",
        },
        {
          type: "worst",
          title: "Worst Case",
          description: "Worst",
          probability: 20,
          impact: "Severe",
          triggers: [],
          early_signals: [],
          response: "Mitigate",
        },
      ],
      alternatives: [],
      kill_questions: [],
      final_stress_test: {
        overall_risk: "medium",
        decision_strength: "moderate",
        confidence: 70,
        recommendation: "proceed",
        reasoning: "Solid plan.",
        top_3_actions_before_commitment: ["Action 1"],
        biggest_assumption: "None",
        biggest_evidence_gap: "None",
        biggest_blind_spot: "None",
        decision_trigger: "Trigger",
      },
    };

    test("demotes fabricated numerical and financial metrics labeled as 'known' when absent from context", () => {
      const mockContext = {
        decision: {
          id: "dec-1",
          title: "Launch Consumer Mobile App",
          description: "We are deciding whether to build a consumer mobile app for productivity tracking.",
          industry: null,
          company_size: null,
          budget: null,
          timeline: null,
          success_definition: null,
        },
      };

      const reportWithFabricatedNumber = {
        ...baseReport,
        assumptions: [
          {
            id: "asm-1",
            statement: "The current customer acquisition cost on Meta is $45",
            confidence: 80,
            impact: "high",
            classification: "known", // Fabricated financial claim
            why_it_matters: "Determines unit economics",
            verification_action: "Check ad manager",
          },
        ],
      };

      const normalized = normalizeReportMetrics(reportWithFabricatedNumber, mockContext);
      // Fabricated $45 must be demoted to 'assumed'
      expect(normalized.assumptions[0].classification).toBe("assumed");
    });

    test("demotes invented organizational departments labeled as 'known' when absent from context", () => {
      const mockContext = {
        decision: {
          id: "dec-2",
          title: "Transition to Direct Advisory",
          description: "Solo boutique consulting transition to recurring retainer models.",
          industry: null,
          company_size: null,
          budget: null,
          timeline: null,
          success_definition: null,
        },
      };

      const reportWithInventedOrg = {
        ...baseReport,
        assumptions: [
          {
            id: "asm-2",
            statement: "The engineering team and VP Sales need to restructure their quotas",
            confidence: 75,
            impact: "high",
            classification: "known", // Fabricated org entity
            why_it_matters: "Team alignment",
            verification_action: "Meet with managers",
          },
        ],
      };

      const normalized = normalizeReportMetrics(reportWithInventedOrg, mockContext);
      expect(normalized.assumptions[0].classification).toBe("assumed");
    });

    test("preserves legitimate user statements containing numbers when present in context", () => {
      const mockContext = {
        decision: {
          id: "dec-3",
          title: "Pricing Increase Evaluation",
          description: "Evaluating raising our core subscription tier from $29 to $49 next month.",
          industry: "SaaS",
          company_size: "10-50",
          budget: 50000,
          timeline: "3 months",
          success_definition: "Maintain 85% retention",
        },
      };

      const reportWithTrueStatedNumbers = {
        ...baseReport,
        assumptions: [
          {
            id: "asm-3",
            statement: "The target new subscription price point is $49",
            confidence: 90,
            impact: "medium",
            classification: "known", // Truly stated in description
            why_it_matters: "Core pricing lever",
            verification_action: "Confirm checkout configuration",
          },
          {
            id: "asm-4",
            statement: "Allocated budget for customer support transition is 50000",
            confidence: 85,
            impact: "medium",
            classification: "known", // Truly stated in budget metadata
            why_it_matters: "Budget headroom",
            verification_action: "Check ledger",
          },
        ],
      };

      const normalized = normalizeReportMetrics(reportWithTrueStatedNumbers, mockContext);
      // Both were explicitly in user context, so 'known' is preserved
      expect(normalized.assumptions[0].classification).toBe("known");
      expect(normalized.assumptions[1].classification).toBe("known");
    });

    test("preserves non-numerical paraphrases without indiscriminate demotion", () => {
      const mockContext = {
        decision: {
          id: "dec-4",
          title: "Expand to German Enterprise Market",
          description: "We are evaluating expanding direct sales into Germany to acquire DACH enterprise clients.",
          industry: null,
          company_size: null,
          budget: null,
          timeline: null,
          success_definition: null,
        },
      };

      const reportWithParaphrase = {
        ...baseReport,
        assumptions: [
          {
            id: "asm-5",
            statement: "The primary expansion geography is the German corporate market",
            confidence: 85,
            impact: "medium",
            classification: "known", // Legitimate paraphrase of user's core intent
            why_it_matters: "Geography focus",
            verification_action: "Review sales territory",
          },
        ],
      };

      const normalized = normalizeReportMetrics(reportWithParaphrase, mockContext);
      // General non-numerical qualitative paraphrase is NOT penalized
      expect(normalized.assumptions[0].classification).toBe("known");
    });

    test("handles equivalent financial number representations (e.g. $50k vs 50000) and demotes genuinely different amounts", () => {
      const mockContext = {
        decision: {
          id: "dec-5",
          title: "Infrastructure Scaling Plan",
          description: "Allocating 50,000 for server infrastructure expansion over the next quarter.",
          industry: "Tech",
          company_size: "10-50",
          budget: 50000,
          timeline: "3 months",
          success_definition: null,
        },
      };

      const reportWithAmounts = {
        ...baseReport,
        assumptions: [
          {
            id: "asm-equiv-1",
            statement: "The planned infrastructure expansion budget is $50k",
            confidence: 85,
            impact: "medium",
            classification: "known", // Equivalent representation of 50,000
            why_it_matters: "Budget headroom",
            verification_action: "Check balance",
          },
          {
            id: "asm-diff-1",
            statement: "The planned marketing spend is $75,000",
            confidence: 80,
            impact: "high",
            classification: "known", // Genuinely different, unstated amount
            why_it_matters: "Burn rate",
            verification_action: "Verify ledger",
          },
        ],
      };

      const normalized = normalizeReportMetrics(reportWithAmounts, mockContext);
      // Equivalent $50k is preserved as 'known'
      expect(normalized.assumptions[0].classification).toBe("known");
      // Genuinely different $75,000 is demoted to 'assumed'
      expect(normalized.assumptions[1].classification).toBe("assumed");
    });

    test("demotes unsupported standalone executive and external entities (CFO, VP Sales, Competitor)", () => {
      const mockContext = {
        decision: {
          id: "dec-6",
          title: "Product Launch Strategy",
          description: "Planning product launch milestones and customer onboarding workflows.",
          industry: null,
          company_size: null,
          budget: null,
          timeline: null,
          success_definition: null,
        },
      };

      const reportWithRoles = {
        ...baseReport,
        assumptions: [
          {
            id: "asm-role-1",
            statement: "The CFO has established a 15% margin threshold for release",
            confidence: 80,
            impact: "high",
            classification: "known", // CFO unstated
            why_it_matters: "Margin requirement",
            verification_action: "Ask finance",
          },
          {
            id: "asm-role-2",
            statement: "Our primary competitor has delayed their competing product launch",
            confidence: 75,
            impact: "high",
            classification: "known", // Competitor unstated
            why_it_matters: "Competitive window",
            verification_action: "Check market",
          },
          {
            id: "asm-role-3",
            statement: "The VP Sales has finalized contract templates",
            confidence: 80,
            impact: "medium",
            classification: "known", // VP Sales unstated
            why_it_matters: "Sales readiness",
            verification_action: "Check CRM",
          },
        ],
      };

      const normalized = normalizeReportMetrics(reportWithRoles, mockContext);
      expect(normalized.assumptions[0].classification).toBe("assumed");
      expect(normalized.assumptions[1].classification).toBe("assumed");
      expect(normalized.assumptions[2].classification).toBe("assumed");
    });

    test("demonstrates architectural limitation of Case A (unrelated matching number token)", () => {
      // Case A Architectural Limitation Demonstration:
      // When a user states "$450 per year" for product price, an unrelated AI claim stating
      // "Customer acquisition cost is $450" shares the number token '450'.
      // A coarse negative filter cannot prove semantic attribution without structured cited spans.
      const mockContext = {
        decision: {
          id: "dec-7",
          title: "Annual Subscription Pricing",
          description: "Our product costs $450 per year for annual upfront subscribers.",
          industry: "SaaS",
          company_size: null,
          budget: null,
          timeline: null,
          success_definition: null,
        },
      };

      const reportWithUnrelatedNumber = {
        ...baseReport,
        assumptions: [
          {
            id: "asm-case-a",
            statement: "Customer acquisition cost is $450 per paid user",
            confidence: 80,
            impact: "high",
            classification: "known",
            why_it_matters: "Payback period",
            verification_action: "Check ad metrics",
          },
        ],
      };

      const normalized = normalizeReportMetrics(reportWithUnrelatedNumber, mockContext);
      // Because '450' is present in user text, the coarse negative filter permits it to remain 'known'.
      // This test explicitly asserts and documents this known limitation.
      expect(normalized.assumptions[0].classification).toBe("known");
    });

    test.describe("Structured Cited-Span Provenance Guard (Phase 2G)", () => {
      const mockContext = {
        decision: {
          id: "dec-p2g",
          title: "Launch Enterprise B2B Tier",
          description: "We are considering launching an enterprise tier priced at $1,200/mo. Our product costs $450 per year for annual consumer subscribers.",
          industry: "B2B SaaS",
          company_size: "10-50",
          budget: 50000,
          timeline: "6 months",
          success_definition: "Reach 20 enterprise logos",
        },
      };

      test("preserves 'known' classification when a valid verbatim quote exists in user context", () => {
        const report = {
          ...baseReport,
          assumptions: [
            {
              id: "asm-valid-quote",
              statement: "The enterprise tier will be priced at $1,200 per month",
              confidence: 90,
              impact: "high",
              classification: "known",
              why_it_matters: "Unit economics",
              verification_action: "Confirm pricing plan",
              source_quote: "$1,200/mo",
            },
          ],
        };

        const normalized = normalizeReportMetrics(report, mockContext);
        expect(normalized.assumptions[0].classification).toBe("known");
        expect(normalized.assumptions[0].source_quote).toBe("$1,200/mo");
      });

      test("demotes 'known' to 'assumed' when source_quote is null or empty whitespace", () => {
        const report = {
          ...baseReport,
          assumptions: [
            {
              id: "asm-null-quote",
              statement: "The enterprise tier will be priced at $1,200 per month",
              confidence: 85,
              impact: "high",
              classification: "known",
              why_it_matters: "Pricing",
              verification_action: "Check",
              source_quote: null,
            },
            {
              id: "asm-empty-quote",
              statement: "Enterprise tier launch planned within 6 months",
              confidence: 85,
              impact: "medium",
              classification: "known",
              why_it_matters: "Roadmap",
              verification_action: "Check",
              source_quote: "   ",
            },
          ],
        };

        const normalized = normalizeReportMetrics(report, mockContext);
        expect(normalized.assumptions[0].classification).toBe("assumed");
        expect(normalized.assumptions[1].classification).toBe("assumed");
      });

      test("demotes 'known' to 'assumed' when source_quote is fabricated and not in user context", () => {
        const report = {
          ...baseReport,
          assumptions: [
            {
              id: "asm-fabricated-quote",
              statement: "Churn rate among early beta testers was under 2%",
              confidence: 80,
              impact: "high",
              classification: "known",
              why_it_matters: "Retention baseline",
              verification_action: "Check mixpanel",
              source_quote: "early beta testers had under 2% churn",
            },
          ],
        };

        const normalized = normalizeReportMetrics(report, mockContext);
        expect(normalized.assumptions[0].classification).toBe("assumed");
      });

      test("demotes 'known' to 'assumed' when source_quote is cited from placeholder metadata", () => {
        const contextWithPlaceholders = {
          decision: {
            id: "dec-placeholders",
            title: "Mobile App Initiative",
            description: "Evaluating building a mobile application.",
            industry: "Not specified",
            company_size: "Not specified",
            budget: null,
            timeline: "Not specified",
            success_definition: "Not specified",
          },
        };

        const report = {
          ...baseReport,
          assumptions: [
            {
              id: "asm-placeholder-quote",
              statement: "No company size was specified by user",
              confidence: 70,
              impact: "low",
              classification: "known",
              why_it_matters: "Context",
              verification_action: "Ask user",
              source_quote: "Not specified",
            },
          ],
        };

        const normalized = normalizeReportMetrics(report, contextWithPlaceholders);
        expect(normalized.assumptions[0].classification).toBe("assumed");
      });

      test("analyzes Case A: exact substring match succeeds on quote but semantic entailment remains an inherent limitation", () => {
        // User stated: "Our product costs $450 per year for annual consumer subscribers."
        // AI asserts: "Customer acquisition cost is $450" and quotes "$450" verbatim.
        // The quote "$450" IS verbatim in context, but semantic attribution is mismatched.
        // Substring verification verifies textual presence, not semantic truth or topical alignment.
        const report = {
          ...baseReport,
          assumptions: [
            {
              id: "asm-case-a-quote",
              statement: "Customer acquisition cost is $450",
              confidence: 80,
              impact: "high",
              classification: "known",
              why_it_matters: "Unit economics",
              verification_action: "Verify ad spend",
              source_quote: "$450",
            },
          ],
        };

        const normalized = normalizeReportMetrics(report, mockContext);
        // Because "$450" is an exact substring in description and passes the coarse numeric filter,
        // it is preserved as 'known'. This verifies that substring matching cannot detect
        // semantic topic misattribution when the quoted words exist elsewhere in context.
        expect(normalized.assumptions[0].classification).toBe("known");
      });

      test("preserves historical assumptions without source_quote property for backward compatibility", () => {
        // Historical report record without the source_quote property
        const historicalReport = {
          ...baseReport,
          assumptions: [
            {
              id: "asm-hist-1",
              statement: "Allocated budget for launch is 50000",
              confidence: 85,
              impact: "medium",
              classification: "known" as const,
              why_it_matters: "Budget headroom",
              verification_action: "Review bank statement",
              // note: source_quote is completely omitted (undefined)
            },
          ],
        };

        const normalized = normalizeReportMetrics(historicalReport, mockContext);
        expect(normalized.assumptions[0].classification).toBe("known");
        expect(normalized.assumptions[0].source_quote).toBeUndefined();
      });

      test("preserves coarse numeric/entity guards in conjunction with source_quote", () => {
        // If an assumption provides a matching quote but asserts an invented number elsewhere in statement
        const report = {
          ...baseReport,
          assumptions: [
            {
              id: "asm-mixed-fraud",
              statement: "Enterprise tier priced at $1,200/mo will achieve 95% gross margin",
              confidence: 80,
              impact: "high",
              classification: "known",
              why_it_matters: "Profitability",
              verification_action: "Calculate COGS",
              source_quote: "$1,200/mo", // Quote is genuine
            },
          ],
        };

        // 95% was never stated anywhere in user context -> coarse numeric guard catches and demotes it!
        const normalized = normalizeReportMetrics(report, mockContext);
        expect(normalized.assumptions[0].classification).toBe("assumed");
      });

      test("preserves recommendation and confidence normalization alongside cited-span provenance", () => {
        const report = {
          ...baseReport,
          final_stress_test: {
            overall_risk: "critical" as const,
            decision_strength: "moderate" as const,
            confidence: 0.85, // legacy decimal
            recommendation: "proceed" as const, // contradictory recommendation under Rule A (critical risk + proceed)
            reasoning: "Should not proceed unconditionally with critical risk rating.",
            top_3_actions_before_commitment: ["Action 1"],
            kill_questions: ["Can we afford it?"],
          },
          assumptions: [
            {
              id: "asm-reconcile",
              statement: "Timeline is 6 months",
              confidence: 0.9,
              impact: "medium" as const,
              classification: "known" as const,
              why_it_matters: "Time constraint",
              verification_action: "Review schedule",
              source_quote: "6 months",
            },
          ],
        };

        const normalized = normalizeReportMetrics(report, mockContext);
        // Coherence reconciliation: critical risk cannot recommend proceed -> reconciled to delay_and_verify
        expect(normalized.final_stress_test.recommendation).toBe("delay_and_verify");
        // Confidence normalized: 0.85 -> 85
        expect(normalized.final_stress_test.confidence).toBe(85);
        // Assumption confidence normalized: 0.9 -> 90
        expect(normalized.assumptions[0].confidence).toBe(90);
        // Valid quote preserved as known
        expect(normalized.assumptions[0].classification).toBe("known");
      });
    });
  });
});
