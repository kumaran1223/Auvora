"use server";

import { revalidatePath } from "next/cache";
import {
  createDecision,
  updateDecision,
  deleteDecision,
  getDecisionById,
} from "@/lib/db/decisions";
import type { DecisionStatus } from "@/types/database";
import { validateDecisionContent } from "@/lib/security/decision-validation";

export async function createDecisionAction(formData: FormData) {
  try {
    const title = (formData.get("title") as string | null)?.trim();
    let description = (formData.get("description") as string | null)?.trim();
    const whyNow = (formData.get("why_now") as string | null)?.trim();
    const industry = (formData.get("industry") as string | null)?.trim() || null;
    const companySize = (formData.get("company_size") as string | null)?.trim() || null;
    const budgetRaw = (formData.get("budget") as string | null)?.trim();
    const timeline = (formData.get("timeline") as string | null)?.trim() || null;
    const successDefinition =
      (formData.get("success_definition") as string | null)?.trim() || null;

    const intendedToServe = (formData.get("intended_to_serve") as string | null)?.trim();
    const intendedToServeCustom = (formData.get("intended_to_serve_custom") as string | null)?.trim();
    const affectedBy = (formData.get("affected_by") as string | null)?.trim();
    const affectedByCustom = (formData.get("affected_by_custom") as string | null)?.trim();

    const validation = validateDecisionContent(title, description);
    if (!validation.valid || !title || !description) {
      return { error: validation.error || "Title and description are required fields." };
    }

    if (whyNow) {
      description = `${description}\n\nWhy now:\n${whyNow}`;
    }

    const finalIntended = intendedToServe === "Other" && intendedToServeCustom ? intendedToServeCustom : intendedToServe;
    if (finalIntended && finalIntended !== "") {
      description = `${description}\n\nIntended to serve:\n${finalIntended}`;
    }

    const finalAffected = affectedBy === "Other" && affectedByCustom ? affectedByCustom : affectedBy;
    if (finalAffected && finalAffected !== "") {
      description = `${description}\n\nWho will be affected:\n${finalAffected}`;
    }

    const budget = budgetRaw && !isNaN(Number(budgetRaw)) ? Number(budgetRaw) : null;

    const decision = await createDecision({
      title,
      description,
      industry,
      company_size: companySize,
      budget,
      timeline,
      success_definition: successDefinition,
      status: "draft",
    });

    return { success: true, decisionId: decision.id };
  } catch {
    return { error: "Unable to create decision. Please try again." };
  }
}

export async function updateDecisionAction(decisionId: string, formData: FormData) {
  try {
    const existing = await getDecisionById(decisionId);
    if (!existing) {
      return { error: "Decision not found or unauthorized." };
    }

    const title = (formData.get("title") as string | null)?.trim();
    const description = (formData.get("description") as string | null)?.trim();
    const industry = (formData.get("industry") as string | null)?.trim() || null;
    const companySize = (formData.get("company_size") as string | null)?.trim() || null;
    const budgetRaw = (formData.get("budget") as string | null)?.trim();
    const timeline = (formData.get("timeline") as string | null)?.trim() || null;
    const successDefinition =
      (formData.get("success_definition") as string | null)?.trim() || null;

    const validation = validateDecisionContent(title, description);
    if (!validation.valid) {
      return { error: validation.error || "Title and description are required fields." };
    }

    const budget = budgetRaw && !isNaN(Number(budgetRaw)) ? Number(budgetRaw) : null;

    await updateDecision(decisionId, {
      title,
      description,
      industry,
      company_size: companySize,
      budget,
      timeline,
      success_definition: successDefinition,
    });

    revalidatePath(`/decisions/${decisionId}`);
    return { success: true };
  } catch {
    return { error: "Unable to update decision. Please try again." };
  }
}

export async function archiveDecisionAction(decisionId: string) {
  try {
    const existing = await getDecisionById(decisionId);
    if (!existing) {
      return { error: "Decision not found or unauthorized." };
    }

    const newStatus: DecisionStatus = existing.status === "archived" ? "draft" : "archived";

    await updateDecision(decisionId, {
      status: newStatus,
    });

    revalidatePath(`/decisions/${decisionId}`);
    return { success: true, status: newStatus };
  } catch {
    return { error: "Unable to archive decision. Please try again." };
  }
}

export async function deleteDecisionAction(decisionId: string) {
  try {
    const existing = await getDecisionById(decisionId);
    if (!existing) {
      return { error: "Decision not found or unauthorized." };
    }

    await deleteDecision(decisionId);

    return { success: true };
  } catch {
    return { error: "Unable to delete decision. Please try again." };
  }
}

