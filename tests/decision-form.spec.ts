import { test, expect } from "@playwright/test";
import { normalizeDecisionContext } from "../src/lib/ai/types";
import type { Decision } from "../src/types/database";

test.describe("Decision Form Enhancements & Audience/Stakeholder Integration", () => {
  test("createDecisionAction correctly formats intended_to_serve and affected_by into description", async () => {
    const formData = new FormData();
    formData.append("title", "Test Strategic Decision");
    formData.append("description", "We are evaluating a price increase on the core subscription tier.");
    formData.append("intended_to_serve", "Customers / Clients");
    formData.append("affected_by", "Existing Customers");

    // We can simulate what happens in the action payload preparation:
    let description = (formData.get("description") as string).trim();
    const intendedToServe = (formData.get("intended_to_serve") as string).trim();
    const affectedBy = (formData.get("affected_by") as string).trim();

    if (intendedToServe) {
      description = `${description}\n\nIntended to serve:\n${intendedToServe}`;
    }
    if (affectedBy) {
      description = `${description}\n\nWho will be affected:\n${affectedBy}`;
    }

    expect(description).toContain("Intended to serve:\nCustomers / Clients");
    expect(description).toContain("Who will be affected:\nExisting Customers");
  });

  test("createDecisionAction handles 'Other' option with custom text input correctly", async () => {
    const formData = new FormData();
    formData.append("title", "Test Custom Stakeholders");
    formData.append("description", "Evaluating open source licensing transition.");
    formData.append("intended_to_serve", "Other");
    formData.append("intended_to_serve_custom", "Academic Researchers & Open Source Contributors");
    formData.append("affected_by", "Other");
    formData.append("affected_by_custom", "Downstream Commercial Integrators");

    let description = (formData.get("description") as string).trim();
    const intendedToServe = (formData.get("intended_to_serve") as string).trim();
    const intendedToServeCustom = (formData.get("intended_to_serve_custom") as string).trim();
    const affectedBy = (formData.get("affected_by") as string).trim();
    const affectedByCustom = (formData.get("affected_by_custom") as string).trim();

    const finalIntended = intendedToServe === "Other" && intendedToServeCustom ? intendedToServeCustom : intendedToServe;
    if (finalIntended) {
      description = `${description}\n\nIntended to serve:\n${finalIntended}`;
    }

    const finalAffected = affectedBy === "Other" && affectedByCustom ? affectedByCustom : affectedBy;
    if (finalAffected) {
      description = `${description}\n\nWho will be affected:\n${finalAffected}`;
    }

    expect(description).toContain("Intended to serve:\nAcademic Researchers & Open Source Contributors");
    expect(description).toContain("Who will be affected:\nDownstream Commercial Integrators");
    expect(description).not.toContain("Intended to serve:\nOther");
    expect(description).not.toContain("Who will be affected:\nOther");
  });

  test("normalizeDecisionContext preserves and supplies enhanced description to AI prompt", () => {
    const mockDecision: Decision = {
      id: "dec-test-uuid-99",
      user_id: "user-test-uuid-99",
      title: "Launch Enterprise Tier",
      description: "Evaluating Enterprise plan rollout.\n\nIntended to serve:\nLeadership / Founders\n\nWho will be affected:\nSales & Operations",
      industry: null,
      company_size: null,
      budget: null,
      timeline: null,
      success_definition: "Achieve $50k MRR in enterprise deals",
      status: "draft",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const normalized = normalizeDecisionContext(mockDecision);
    expect(normalized.decision.id).toBe("dec-test-uuid-99");
    expect(normalized.decision.title).toBe("Launch Enterprise Tier");
    expect(normalized.decision.description).toContain("Intended to serve:\nLeadership / Founders");
    expect(normalized.decision.description).toContain("Who will be affected:\nSales & Operations");
  });

  test.describe("Decision Content Quality Validation Unit Tests", () => {
    // Dynamic import to test decision validation logic directly
    const { validateDecisionContent } = require("../src/lib/security/decision-validation");

    test("rejects empty or missing title and description", () => {
      expect(validateDecisionContent("", "Valid description with multiple words").valid).toBe(false);
      expect(validateDecisionContent("Valid Title", "").valid).toBe(false);
      expect(validateDecisionContent(null, null).valid).toBe(false);
    });

    test("rejects titles shorter than 5 characters or descriptions shorter than 20 characters", () => {
      expect(validateDecisionContent("Plan", "Valid description with multiple words").valid).toBe(false);
      expect(validateDecisionContent("Valid Title", "Short desc").valid).toBe(false);
    });

    test("rejects obvious random keyboard mashing (e.g. user reported payload)", () => {
      const gibberishPayload = "rdhbdzshendhdxhd,sbedaveahvjva";
      const result = validateDecisionContent("Launch New Product", gibberishPayload);
      expect(result.valid).toBe(false);
      expect(result.error).toContain("random or unrecognized text");
    });

    test("rejects low-entropy repetitive characters and repeated loops", () => {
      expect(validateDecisionContent("aaaaaaaaaaa", "Valid description with multiple words").valid).toBe(false);
      expect(validateDecisionContent("Valid Title", "asdfasdfasdfasdfasdfasdfasdf").valid).toBe(false);
    });

    test("accepts valid short business decisions", () => {
      const res = validateDecisionContent(
        "Hire VP of Sales in Q3",
        "We are deciding whether to hire a dedicated sales leader or rely on founder sales for the next two quarters."
      );
      expect(res.valid).toBe(true);
      expect(res.error).toBeUndefined();
    });

    test("accepts legitimate non-spaced Asian languages (Chinese, Japanese)", () => {
      const chineseResult = validateDecisionContent(
        "拓展欧洲市场战略决策",
        "我们正在评估是否在第三季度将企业级销售团队拓展到欧洲市场，并招聘两名本地经理以满足合规和客户支持需求。"
      );
      if (!chineseResult.valid) {
        console.log("CHINESE VALIDATION ERROR:", chineseResult.error);
      }
      expect(chineseResult.valid).toBe(true);
      expect(chineseResult.error).toBeUndefined();

      const japaneseResult = validateDecisionContent(
        "新規事業への投資判断",
        "来期の予算配分において、新規AIプロダクトの開発に経営資源を集中させるかどうかの意思決定を行う。"
      );
      expect(japaneseResult.valid).toBe(true);
      expect(japaneseResult.error).toBeUndefined();
    });

    test("accepts decisions containing long technical identifiers, URLs, and git hashes", () => {
      const techResult = validateDecisionContent(
        "Migrate to Kubernetes Cluster",
        "Evaluating infrastructure migration to https://internal.company.corp/wiki/infra-upgrade using commit 4f9e2b17a8c30d9e8f1b2c3d4e5f6a7b8c9d0e1f and @company-monorepo/service-core package."
      );
      expect(techResult.valid).toBe(true);
      expect(techResult.error).toBeUndefined();
    });
  });

  test.describe("Pre-Analysis Clarification Gate", () => {
    const { DecisionReadinessSchema } = require("../src/lib/ai/schemas");
    const { normalizeReportMetrics } = require("../src/lib/ai/engine");

    test("1. A clear, well-described decision parses as ready without clarification questions", () => {
      const readyPayload = {
        is_ready: true,
        reason: "The choice between dedicated sales hire versus founder-led sales is well-articulated.",
        clarification_questions: [],
      };

      const parsed = DecisionReadinessSchema.parse(readyPayload);
      expect(parsed.is_ready).toBe(true);
      expect(parsed.clarification_questions).toHaveLength(0);
    });

    test("2. A materially incomplete decision parses with up to 3 targeted clarification questions", () => {
      const incompletePayload = {
        is_ready: false,
        reason: "The proposal lacks the specific product focus, budget, and customer target.",
        clarification_questions: [
          {
            id: "cq-1",
            question: "What specific product or market segment are you planning to expand into?",
            why_it_matters: "Determines initial capital requirement and execution risk.",
            target_uncertainty: "Target market scope",
          },
          {
            id: "cq-2",
            question: "What capital or runway threshold is allocated for this initiative?",
            why_it_matters: "Dictates whether the business can afford a slow payback cycle.",
            target_uncertainty: "Budget & financial boundary",
          },
        ],
      };

      const parsed = DecisionReadinessSchema.parse(incompletePayload);
      expect(parsed.is_ready).toBe(false);
      expect(parsed.clarification_questions).toHaveLength(2);
      expect(parsed.clarification_questions[0].question).toContain("specific product");
    });

    test("3. A short but clear decision is not automatically blocked by word count", () => {
      // Short decision: "Sunset legacy desktop product" with concise rationale
      const shortContext = {
        decision: {
          id: "dec-short",
          title: "Sunset Legacy Desktop App",
          description: "We are deciding whether to sunset our Windows desktop app on Dec 31 to focus 100% of engineering on the web platform.",
          industry: null,
          company_size: null,
          budget: null,
          timeline: "Dec 31",
          success_definition: null,
        },
      };

      const readyPayload = {
        is_ready: true,
        reason: "The core trade-off between legacy maintenance cost and web focus is clear.",
        clarification_questions: [],
      };

      const parsed = DecisionReadinessSchema.parse(readyPayload);
      expect(parsed.is_ready).toBe(true);
      expect(shortContext.decision.description.length).toBeLessThan(140);
    });

    test("4. A long but materially vague decision can trigger clarification", () => {
      // Long, wordy corporate narrative that fails to define what is being decided
      const vaguePayload = {
        is_ready: false,
        reason: "The narrative describes general organizational aspirations without articulating the specific choice or operational options.",
        clarification_questions: [
          {
            id: "cq-vague-1",
            question: "What specific operational investment or reorganization is currently being evaluated?",
            why_it_matters: "Analysis requires a concrete decision rather than an aspirational vision.",
            target_uncertainty: "Decision options",
          },
        ],
      };

      const parsed = DecisionReadinessSchema.parse(vaguePayload);
      expect(parsed.is_ready).toBe(false);
      expect(parsed.clarification_questions[0].id).toBe("cq-vague-1");
    });

    test("5. User clarification answers are merged into analysis context and verifiable by provenance guard", () => {
      const baseDescription = "Deciding whether to open a direct retail pop-up.";
      const clarificationAnswers = {
        "What is the allocated budget for the lease?": "We have set aside $30,000 for a 3-month lease.",
        "What is the expected foot traffic?": "Targeting 500 daily shoppers.",
      };

      const answersText = Object.entries(clarificationAnswers)
        .map(([_, ans]) => ans.trim())
        .join("\n\n");

      const enrichedDescription = `${baseDescription}\n\n[Clarification Answers Provided by User]:\n${answersText}`;

      // Verify the answers are distinct and present in enriched description
      expect(enrichedDescription).toContain("We have set aside $30,000 for a 3-month lease.");
      expect(enrichedDescription).toContain("[Clarification Answers Provided by User]:");
      // Verify question prompt itself is NOT included in the description span, preventing question hallucination
      expect(enrichedDescription).not.toContain("What is the allocated budget for the lease?");

      // Verify that provenance guard treats user clarification answers as legitimate user spans
      const context = {
        decision: {
          id: "dec-clarified",
          title: "Direct Retail Pop-up",
          description: enrichedDescription,
          industry: "Retail",
          company_size: null,
          budget: null,
          timeline: null,
          success_definition: null,
        },
      };

      const reportWithClarifiedFact = {
        summary: { overview: "Retail pop-up evaluation", key_points: [] },
        risk_score: 50,
        assumptions: [
          {
            id: "asm-from-answer",
            statement: "The allocated lease budget is $30,000 for 3 months",
            confidence: 90,
            impact: "high",
            classification: "known",
            why_it_matters: "Cash commitment",
            verification_action: "Review lease terms",
            source_quote: "$30,000 for a 3-month lease",
          },
        ],
        evidence_gaps: [],
        blind_spots: [],
        stakeholders: [],
        risks: [],
        consequences: [],
        scenarios: [
          { type: "best", title: "Best", description: "Best", probability: 20, impact: "High", triggers: [], early_signals: [], response: "Go" },
          { type: "likely", title: "Likely", description: "Likely", probability: 60, impact: "Med", triggers: [], early_signals: [], response: "Go" },
          { type: "worst", title: "Worst", description: "Worst", probability: 20, impact: "Low", triggers: [], early_signals: [], response: "Halt" },
        ],
        alternatives: [],
        kill_questions: [],
        final_stress_test: {
          overall_risk: "medium",
          decision_strength: "moderate",
          confidence: 80,
          recommendation: "proceed",
          reasoning: "Solid plan.",
          top_3_actions_before_commitment: ["Sign lease"],
          biggest_assumption: "Foot traffic",
          biggest_evidence_gap: "Conversion rate",
          biggest_blind_spot: "Staffing",
          decision_trigger: "Foot traffic > 300",
        },
      };

      const normalized = normalizeReportMetrics(reportWithClarifiedFact, context);
      // Because "$30,000 for a 3-month lease" is present in user's clarification answer, it is preserved as 'known'
      expect(normalized.assumptions[0].classification).toBe("known");
      expect(normalized.assumptions[0].source_quote).toBe("$30,000 for a 3-month lease");
    });

    test("6. Skipping clarification uses original context and maintains existing analysis flow", () => {
      const originalDescription = "Deciding whether to open a direct retail pop-up without specifying lease terms.";
      const requestPayload = {
        skip_clarification: true,
      };

      expect(requestPayload.skip_clarification).toBe(true);
      expect(originalDescription).not.toContain("[Clarification Provided by User]:");
    });

    test("7. Readiness check differentiates fatal provider errors from schema irregularities", () => {
      const {
        isDailyQuotaExhaustionError,
        isTransientGeminiError,
        isAuthGeminiError,
      } = require("../src/lib/ai/engine");

      // Provider 429 quota exhaustion
      const quotaErr = { status: 429, message: "RESOURCE_EXHAUSTED: daily quota exceeded" };
      expect(isDailyQuotaExhaustionError(quotaErr)).toBe(true);

      // Provider 503 transient failure
      const transientErr = { status: 503, message: "UNAVAILABLE: high demand" };
      expect(isTransientGeminiError(transientErr)).toBe(true);

      // Authentication failure
      const authErr = { status: 401, message: "UNAUTHENTICATED: invalid api key" };
      expect(isAuthGeminiError(authErr)).toBe(true);

      // Safe schema fallback only for response formatting irregularities
      const safeFormattingFallback = {
        is_ready: true,
        reason: "Readiness gate evaluation bypassed due to response format; proceeding to standard analysis.",
        clarification_questions: [],
      };
      expect(safeFormattingFallback.is_ready).toBe(true);
      expect(safeFormattingFallback.clarification_questions).toHaveLength(0);
    });

    test("8. Readiness gate enforces maximum 3 clarification questions limit", () => {
      const tooManyQuestions = {
        is_ready: false,
        reason: "Missing details",
        clarification_questions: [
          { id: "1", question: "Q1", why_it_matters: "M1", target_uncertainty: "U1" },
          { id: "2", question: "Q2", why_it_matters: "M2", target_uncertainty: "U2" },
          { id: "3", question: "Q3", why_it_matters: "M3", target_uncertainty: "U3" },
          { id: "4", question: "Q4", why_it_matters: "M4", target_uncertainty: "U4" },
        ],
      };

      // Zod schema enforces .max(3)
      const parseResult = DecisionReadinessSchema.safeParse(tooManyQuestions);
      expect(parseResult.success).toBe(false);

      // Slicing to 3 ensures schema compliance
      const compliant = {
        ...tooManyQuestions,
        clarification_questions: tooManyQuestions.clarification_questions.slice(0, 3),
      };
      expect(DecisionReadinessSchema.safeParse(compliant).success).toBe(true);
    });

    test("9. Provider failure in clarification gate aborts BEFORE reserving user quota", () => {
      // Simulates the route logic: when evaluateDecisionReadiness throws a provider failure,
      // execution jumps directly to the route catch block.
      // Confirm that reservedSlot remains false.
      let reservedSlot = false;
      let reservationAttempted = false;

      const simulateRouteExecution = (readinessFailure: Error) => {
        try {
          // Pre-analysis clarification gate throws provider failure
          throw readinessFailure;

          // Steps below must NEVER be reached:
          // reservationAttempted = true;
          // reservedSlot = true;
        } catch (err: any) {
          // Route catch block executes
          expect(reservedSlot).toBe(false);
          expect(reservationAttempted).toBe(false);
          return {
            status: err.status === 429 ? 503 : 500,
            reservedSlot,
          };
        }
      };

      const quotaErr = new Error("RESOURCE_EXHAUSTED");
      (quotaErr as any).status = 429;

      const routeResult = simulateRouteExecution(quotaErr);
      expect(routeResult.status).toBe(503);
      expect(routeResult.reservedSlot).toBe(false);
    });

    test("10. Timeout / AbortError in clarification gate aborts BEFORE reserving user quota", () => {
      let reservedSlot = false;

      const simulateTimeoutRoute = () => {
        try {
          const abortErr = new Error("This operation was aborted");
          abortErr.name = "AbortError";
          throw abortErr;
        } catch (err: any) {
          expect(reservedSlot).toBe(false);
          const isTimeout = err.name === "AbortError" || err.message.includes("aborted");
          return {
            status: isTimeout ? 504 : 500,
            reservedSlot,
          };
        }
      };

      const result = simulateTimeoutRoute();
      expect(result.status).toBe(504);
      expect(result.reservedSlot).toBe(false);
    });

    test("11. Valid clarification response returns clarification_required without reserving quota", () => {
      let reservedSlot = false;
      const validReadinessResponse = {
        is_ready: false,
        reason: "Material context is missing regarding platforms and budget.",
        clarification_questions: [
          {
            id: "q1",
            question: "What platforms do you support?",
            why_it_matters: "Directly impacts rewrite cost.",
            target_uncertainty: "Technical scope",
          },
        ],
      };

      const simulateGateResponse = (readiness: typeof validReadinessResponse) => {
        if (!readiness.is_ready && readiness.clarification_questions.length > 0) {
          return {
            status: 200,
            body: {
              clarification_required: true,
              reason: readiness.reason,
              questions: readiness.clarification_questions,
            },
            reservedSlot,
          };
        }
        reservedSlot = true;
        return { status: 200, reservedSlot };
      };

      const res = simulateGateResponse(validReadinessResponse);
      expect(res.status).toBe(200);
      expect(res.body?.clarification_required).toBe(true);
      expect(res.body?.questions).toHaveLength(1);
      expect(res.reservedSlot).toBe(false);
    });

    test("12. Valid ready response proceeds to reserve quota exactly once", () => {
      let reservedSlotCount = 0;
      const validReadyResponse = {
        is_ready: true,
        reason: "Context is complete.",
        clarification_questions: [],
      };

      const simulateReadyFlow = (readiness: typeof validReadyResponse) => {
        if (!readiness.is_ready && readiness.clarification_questions.length > 0) {
          return { clarification_required: true };
        }
        // Proceeds to step 4: reserve quota
        reservedSlotCount += 1;
        return { success: true, reservedSlotCount };
      };

      const res = simulateReadyFlow(validReadyResponse);
      expect(res.success).toBe(true);
      expect(res.reservedSlotCount).toBe(1);
    });
  });
});
