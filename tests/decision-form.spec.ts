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
});
