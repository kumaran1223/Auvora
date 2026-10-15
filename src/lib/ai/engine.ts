import { GoogleGenAI } from "@google/genai";
import {
  AuvoraReportSchema,
  type AuvoraReportData,
  AuvoraReplaySchema,
  type AuvoraReplayData,
  AuvoraPatternReportSchema,
  type AuvoraPatternReportData,
  DecisionReadinessSchema,
  type DecisionReadinessData,
} from "./schemas";
import {
  AUVORA_SYSTEM_PROMPT,
  AUVORA_REPLAY_SYSTEM_PROMPT,
  AUVORA_PATTERN_SYSTEM_PROMPT,
  AUVORA_READINESS_SYSTEM_PROMPT,
} from "./prompts";
import type {
  NormalizedDecisionContext,
  NormalizedReplayContext,
  NormalizedPatternInput,
} from "./types";
import { createClient } from "@supabase/supabase-js";
import { normalizePercentage } from "@/lib/utils";

export class GlobalProviderQuotaExhaustedError extends Error {
  constructor(message = "Auvora's AI analysis is temporarily unavailable. Please try again later.") {
    super(message);
    this.name = "GlobalProviderQuotaExhaustedError";
  }
}

export class GlobalProviderGuardError extends Error {
  constructor(message = "Unable to safely reserve a provider request.") {
    super(message);
    this.name = "GlobalProviderGuardError";
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let adminSupabaseClient: any = null;
function getAdminSupabaseClient() {
  if (adminSupabaseClient) return adminSupabaseClient;

  const url = process.env["NEXT_PUBLIC_SUPABASE_URL"];
  const secretKey = process.env["SUPABASE_SECRET_KEY"];

  if (!url || !secretKey) {
    return null;
  }
  adminSupabaseClient = createClient(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  return adminSupabaseClient;
}

async function reserveProviderRequest(provider: string = "gemini"): Promise<void> {
  const limitStr = process.env["AUVORA_GEMINI_DAILY_REQUEST_LIMIT"];
  const limit = limitStr ? parseInt(limitStr, 10) : 500;

  if (isNaN(limit) || limit <= 0) {
    throw new GlobalProviderGuardError("Invalid AUVORA_GEMINI_DAILY_REQUEST_LIMIT configuration.");
  }

  const supabase = getAdminSupabaseClient();
  if (!supabase) {
    console.error("Global AI guard failed: SUPABASE_SECRET_KEY not configured.");
    throw new GlobalProviderGuardError();
  }

  const t_guard_start = performance.now();
  const { data, error } = await supabase.rpc("reserve_ai_provider_request", {
    p_provider: provider,
    p_daily_limit: limit
  });
  console.log(`[AI LATENCY] global-provider-guard: ${Math.round(performance.now() - t_guard_start)}ms`);

  if (error) {
    console.error("Global AI guard error (masked from client):", error.message);
    throw new GlobalProviderGuardError();
  }

  if (data === false) {
    throw new GlobalProviderQuotaExhaustedError();
  }
}

function getGeminiClient(): { ai: GoogleGenAI; model: string } {
  const apiKey = process.env["GEMINI_API_KEY"];
  if (!apiKey || apiKey.trim() === "") {
    throw new Error("Gemini API key is not configured on the server.");
  }

  const model = (process.env["GEMINI_MODEL"] || "gemini-3.5-flash").trim();

  const ai = new GoogleGenAI({ apiKey });
  return { ai, model };
}

export function isAuthGeminiError(err: unknown): boolean {
  if (!err) return false;
  const str = String(err).toLowerCase();
  const msg = err instanceof Error ? err.message.toLowerCase() : "";
  const status = (err as { status?: string | number })?.status;
  const code = (err as { code?: string | number })?.code;

  return (
    status === 401 ||
    status === 403 ||
    status === "UNAUTHENTICATED" ||
    status === "PERMISSION_DENIED" ||
    code === 401 ||
    code === 403 ||
    code === "UNAUTHENTICATED" ||
    code === "PERMISSION_DENIED" ||
    str.includes("unauthenticated") ||
    str.includes("permission_denied") ||
    str.includes("api key") ||
    msg.includes("unauthenticated") ||
    msg.includes("permission_denied") ||
    msg.includes("api key")
  );
}

export function isTransientGeminiError(err: unknown): boolean {
  if (!err) return false;
  const str = String(err).toLowerCase();
  const msg = err instanceof Error ? err.message.toLowerCase() : "";
  const status = (err as { status?: string | number })?.status;
  const code = (err as { code?: string | number })?.code;

  return (
    status === 503 ||
    status === "UNAVAILABLE" ||
    code === 503 ||
    code === "UNAVAILABLE" ||
    str.includes("503") ||
    str.includes("unavailable") ||
    str.includes("high demand") ||
    msg.includes("503") ||
    msg.includes("unavailable") ||
    msg.includes("high demand")
  );
}

export function isDailyQuotaExhaustionError(err: unknown): boolean {
  if (!err) return false;
  const str = String(err).toLowerCase();
  const msg = err instanceof Error ? err.message.toLowerCase() : "";
  const status = (err as { status?: string | number })?.status;
  const code = (err as { code?: string | number })?.code;

  return (
    status === 429 ||
    status === "RESOURCE_EXHAUSTED" ||
    code === 429 ||
    code === "RESOURCE_EXHAUSTED" ||
    str.includes("429") ||
    str.includes("resource_exhausted") ||
    str.includes("free_tier_requests") ||
    msg.includes("429") ||
    msg.includes("resource_exhausted") ||
    msg.includes("free_tier_requests")
  );
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Custom adapter to convert Zod 4 schemas to Gemini-compatible JSON Schema.
// Gemini's responseSchema supports only a restricted JSON Schema subset.
// Constraints such as maxLength, minLength, maxItems, and minItems are NOT
// supported by Gemini Structured Output and must NOT be emitted here.
// All length/count limits are enforced exclusively by AuvoraReportSchema.parse()
// after generation.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function zodToJsonSchemaCustom(schema: any): any {
  if (!schema || !schema._def) return {};
  const def = schema._def;

  switch (def.type) {
    case 'string':
      return { type: 'string' };
    case 'number':
      return { type: 'number' };
    case 'boolean':
      return { type: 'boolean' };
    case 'array':
      return { type: 'array', items: zodToJsonSchemaCustom(def.element) };
    case 'enum':
      return { type: 'string', enum: Object.keys(def.entries) };
    case 'object': {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const properties: any = {};
      const required: string[] = [];
      for (const [key, propSchema] of Object.entries(def.shape)) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const propDef = (propSchema as any)._def;
        if (propDef && propDef.type === 'optional') {
          properties[key] = zodToJsonSchemaCustom(propDef.innerType);
        } else {
          properties[key] = zodToJsonSchemaCustom(propSchema);
          required.push(key);
        }
      }
      return {
        type: 'object',
        properties,
        required: required.length > 0 ? required : undefined,
        additionalProperties: false,
      };
    }
    case 'optional':
    case 'nullable':
      return zodToJsonSchemaCustom(def.innerType);
    default:
      return {};
  }
}

// Safe Gemini error classifier — logs only structural, non-sensitive information.
// Does NOT log API keys, prompts, schemas, user content, or full responses.
function logGeminiError(model: string, err: unknown): void {
  try {
    const e = err as Record<string, unknown>;
    const status = (e["status"] ?? e["code"] ?? e["httpStatus"] ?? undefined) as string | number | undefined;
    const rawMessage = err instanceof Error ? err.message : String(err);
    const message = rawMessage.slice(0, 200);

    let category: string = "other";
    if (
      status === 401 || status === 403 ||
      String(status) === "UNAUTHENTICATED" || String(status) === "PERMISSION_DENIED" ||
      message.toLowerCase().includes("api key") || message.toLowerCase().includes("unauthenticated")
    ) {
      category = "authentication";
    } else if (
      status === 400 ||
      String(status) === "INVALID_ARGUMENT" ||
      message.toLowerCase().includes("invalid") || message.toLowerCase().includes("400")
    ) {
      category = "invalid_request";
    } else if (
      status === 429 ||
      String(status) === "RESOURCE_EXHAUSTED" ||
      message.toLowerCase().includes("429") || message.toLowerCase().includes("resource_exhausted") ||
      message.toLowerCase().includes("quota")
    ) {
      // NOTE: isDailyQuotaExhaustionError() treats all 429 as daily quota — this includes
      // temporary RPM rate limits. This limitation is known and not changed here.
      category = "rate_limit_or_daily_quota";
    } else if (
      status === 503 ||
      String(status) === "UNAVAILABLE" ||
      message.toLowerCase().includes("503") || message.toLowerCase().includes("unavailable")
    ) {
      category = "transient";
    }

    const retryable = category === "transient" || category === "rate_limit_or_daily_quota";

    console.error("[AI GEMINI ERROR]", JSON.stringify({
      model,
      status: status ?? "unknown",
      category,
      retryable,
      message,
    }));
  } catch {
    // Never let diagnostic logging crash the request flow
  }
}

function reconcileStressTestCoherence(report: AuvoraReportData): AuvoraReportData["final_stress_test"] {
  const fst = { ...report.final_stress_test };
  const hasCriticalRisk = fst.overall_risk === "critical";
  const hasWeakStrength = fst.decision_strength === "weak";
  const hasHighOrCriticalRisk = fst.overall_risk === "high" || fst.overall_risk === "critical";

  const concreteActions = (fst.top_3_actions_before_commitment || []).filter(
    (a) => typeof a === "string" && a.trim().length > 0
  );

  const hasCriticalEvidenceGap = (report.evidence_gaps || []).some(
    (g) => g.decision_impact === "critical"
  );

  let reconciliationNote = "";

  // Rule A: If recommendation is proceed and overall_risk is critical or decision_strength is weak
  if (fst.recommendation === "proceed" && (hasCriticalRisk || hasWeakStrength)) {
    fst.recommendation = "delay_and_verify";
    reconciliationNote =
      "[Reconciliation: Recommendation adjusted to 'delay_and_verify' because critical risk or weak decision strength precludes unconditional commitment.]";
  }
  // Rule B: If recommendation is proceed_with_conditions, risk is high or critical, and no concrete actions exist
  else if (
    fst.recommendation === "proceed_with_conditions" &&
    hasHighOrCriticalRisk &&
    concreteActions.length === 0
  ) {
    fst.recommendation = "delay_and_verify";
    reconciliationNote =
      "[Reconciliation: Recommendation adjusted to 'delay_and_verify' because conditional progress requires concrete pre-commitment actions for elevated risk.]";
  }
  // Rule C: If recommendation is proceed, at least one evidence gap is critical, and confidence < 50
  else if (fst.recommendation === "proceed" && hasCriticalEvidenceGap && fst.confidence < 50) {
    fst.recommendation = "delay_and_verify";
    reconciliationNote =
      "[Reconciliation: Recommendation adjusted to 'delay_and_verify' because critical evidence gaps and low analytical confidence require resolution before commitment.]";
  }

  // Prepend note if adjusted and avoid duplicate notes if normalized multiple times
  if (reconciliationNote && !fst.reasoning.includes("[Reconciliation:")) {
    const maxReasoningLen = 800 - reconciliationNote.length - 1; // space separator
    const originalTrimmed = fst.reasoning.trim();
    const truncatedOriginal =
      maxReasoningLen > 0
        ? originalTrimmed.slice(0, maxReasoningLen).trimEnd()
        : "";
    fst.reasoning = truncatedOriginal
      ? `${reconciliationNote} ${truncatedOriginal}`
      : reconciliationNote.slice(0, 800);
  }

  return fst;
}

/**
 * Normalizes a numeric token string to an integer value if it represents a standard currency or amount.
 * Handles abbreviations like 50k -> 50000, 1m -> 1000000, and comma-separated numbers (50,000 -> 50000).
 */
function parseNumericValue(token: string): number | null {
  const clean = token.toLowerCase().replace(/[\$\s,]/g, "");
  if (!clean) return null;

  const kMatch = clean.match(/^(\d+(?:\.\d+)?)\s*k$/);
  if (kMatch && kMatch[1]) {
    return Math.round(parseFloat(kMatch[1]) * 1000);
  }

  const mMatch = clean.match(/^(\d+(?:\.\d+)?)\s*m$/);
  if (mMatch && mMatch[1]) {
    return Math.round(parseFloat(mMatch[1]) * 1000000);
  }

  const bMatch = clean.match(/^(\d+(?:\.\d+)?)\s*b$/);
  if (bMatch && bMatch[1]) {
    return Math.round(parseFloat(bMatch[1]) * 1000000000);
  }

  const num = parseFloat(clean);
  return isNaN(num) ? null : num;
}

/**
 * Checks whether a specific numeric token from an assumption has an equivalent representation
 * in the user context. Compares verbatim tokens as well as normalized numerical values (e.g. 50k vs 50000).
 *
 * NOTE / ARCHITECTURAL LIMITATION (Case A):
 * Checking whether a numerical amount appears in user context is a coarse negative filter, NOT
 * an affirmative proof of attribution. If a user states "Product price is $450", an assumption
 * claiming "Customer acquisition cost is $450" shares the number token '450' and will not be
 * demoted by numerical matching alone. Eliminating this attribution gap requires structured
 * cited-span provenance (e.g. source_quote verification), which is documented for future phases.
 */
function isNumericTokenPresentInContext(numStr: string, fullUserText: string): boolean {
  const cleanedRaw = numStr.replace(/[^0-9a-z]/gi, "").toLowerCase();
  if (!cleanedRaw) return true;

  // Direct verbatim substring check (e.g. "450" in "our product costs $450")
  if (fullUserText.includes(cleanedRaw)) {
    return true;
  }

  // Equivalent numerical value check (e.g., "$50k" vs "50000" or "50,000")
  const parsedVal = parseNumericValue(numStr);
  if (parsedVal != null) {
    // Check if the integer string exists in user text
    if (fullUserText.includes(String(parsedVal))) {
      return true;
    }

    // Extract all numbers from user text and compare numeric values
    const userNumbers = fullUserText.match(/(\$\s*\d+[\d,.]*|\d+[\d,.]*\s*%|\b\d+[\d,.]*\s*(?:months?|weeks?|days?|years?|k|m|b)?\b|\b\d{2,}\b)/gi) || [];
    for (const uNum of userNumbers) {
      const uVal = parseNumericValue(uNum);
      if (uVal != null && uVal === parsedVal) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Coarse negative guard for assumptions labeled 'known'.
 *
 * IMPORTANT LIMITATION:
 * This guard is a coarse negative filter to catch obvious ungrounded numbers and fabricated
 * corporate structures. It does NOT provide a cryptographic or semantic guarantee of provenance,
 * nor does it prove the factual truth of any claim. Unrelated claims that coincidentally share
 * numbers or non-monitored prose are not guaranteed to be caught.
 */
function guardAssumptionProvenance(
  assumptions: AuvoraReportData["assumptions"],
  context?: NormalizedDecisionContext
): AuvoraReportData["assumptions"] {
  if (!context || !context.decision) {
    return assumptions;
  }

  // Aggregate genuinely provided user fields into valid search spans (excluding placeholders)
  const isGenuine = (val: unknown): val is string => {
    if (typeof val !== "string") return false;
    const trimmed = val.trim().toLowerCase();
    return trimmed.length > 0 && trimmed !== "not specified";
  };

  const validUserSpans: string[] = [];
  if (isGenuine(context.decision.title)) validUserSpans.push(context.decision.title);
  if (isGenuine(context.decision.description)) validUserSpans.push(context.decision.description);
  if (isGenuine(context.decision.industry)) validUserSpans.push(context.decision.industry);
  if (isGenuine(context.decision.company_size)) validUserSpans.push(context.decision.company_size);
  if (isGenuine(context.decision.timeline)) validUserSpans.push(context.decision.timeline);
  if (isGenuine(context.decision.success_definition)) validUserSpans.push(context.decision.success_definition);
  if (context.decision.budget != null) {
    validUserSpans.push(String(context.decision.budget));
  }

  const normalizeWs = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
  const normalizedUserSpans = validUserSpans.map(normalizeWs);
  const fullUserText = normalizedUserSpans.join(" ");

  return assumptions.map((a) => {
    // Only examine claims tagged as 'known' (Stated by User)
    if (a.classification !== "known") {
      return a;
    }

    // A. Structured cited-span provenance check
    // If source_quote property is present:
    // A claim classified as "known" must have a non-empty string that is an exact substring of genuine user input.
    // If source_quote is null, empty, whitespace-only, or not found in context, downgrade to "assumed".
    // For legacy/historical reports or inputs where source_quote is undefined, bypass quote check and proceed to coarse filters.
    if ("source_quote" in a) {
      const quote = a.source_quote;
      if (!quote || typeof quote !== "string" || !quote.trim()) {
        return {
          ...a,
          classification: "assumed",
        };
      }

      const normQuote = normalizeWs(quote);
      const quoteFoundInContext = normalizedUserSpans.some((span) => span.includes(normQuote));
      if (!quoteFoundInContext) {
        return {
          ...a,
          classification: "assumed",
        };
      }
    }

    const statement = a.statement || "";
    const statementLower = statement.toLowerCase();

    // B. Coarse numeric and financial figure sanity check
    const numericMatches = statement.match(/(\$\s*\d+[\d,.]*|\d+[\d,.]*\s*%|\b\d+[\d,.]*\s*(?:months?|weeks?|days?|years?|k|m|b|usd|eur|gbp)\b|\b\d{2,}\b)/gi);

    if (numericMatches && numericMatches.length > 0) {
      for (const numStr of numericMatches) {
        if (!isNumericTokenPresentInContext(numStr, fullUserText)) {
          return {
            ...a,
            classification: "assumed",
          };
        }
      }
    }

    // 2. Check for organizational / corporate / external entities when none were stated:
    // Uses focused phrases and word boundaries to avoid excessive false positives.
    const orgEntityKeywords = [
      "board of directors",
      "engineering team",
      "sales department",
      "sales team",
      "hr department",
      "compliance officer",
      "shareholders",
      "investors",
      "venture capital",
      "vp sales",
      "vice president",
      "chief financial officer",
      "cfo",
      "chief executive officer",
      "ceo",
      "chief technology officer",
      "cto",
      "directors",
      "competitors",
      "competitor",
      "vendors",
      "vendor",
      "suppliers",
      "supplier",
      "regulators",
      "auditors",
    ];

    for (const kw of orgEntityKeywords) {
      // Use word-boundary check for short acronyms like cfo, ceo, cto to avoid substring matches
      const isShortAcronym = kw.length <= 4;
      const kwMatches = isShortAcronym
        ? new RegExp(`\\b${kw}\\b`, "i").test(statementLower)
        : statementLower.includes(kw);

      if (kwMatches) {
        const userHasKw = isShortAcronym
          ? new RegExp(`\\b${kw}\\b`, "i").test(fullUserText)
          : fullUserText.includes(kw);

        if (!userHasKw) {
          return {
            ...a,
            classification: "assumed",
          };
        }
      }
    }

    return a;
  });
}

export function normalizeReportMetrics(
  report: AuvoraReportData,
  context?: NormalizedDecisionContext
): AuvoraReportData {
  const reconciledFinal = reconcileStressTestCoherence(report);
  const guardedAssumptions = guardAssumptionProvenance(report.assumptions, context);

  return {
    ...report,
    assumptions: guardedAssumptions.map((a) => ({
      ...a,
      confidence: normalizePercentage(a.confidence),
    })),
    scenarios: report.scenarios.map((s) => ({
      ...s,
      probability: normalizePercentage(s.probability),
    })),
    final_stress_test: {
      ...reconciledFinal,
      confidence: normalizePercentage(reconciledFinal.confidence),
    },
  };
}

export async function runAuvoraAnalysis(
  context: NormalizedDecisionContext
): Promise<AuvoraReportData> {
  const { ai, model } = getGeminiClient();

  const userPrompt = `
Please stress-test the following business decision using the Auvora Analysis Framework:

DECISION METADATA & CONTEXT:
- Title: ${context.decision.title}
- Description: ${context.decision.description}
- Industry: ${context.decision.industry ?? "Not specified"}
- Company Size: ${context.decision.company_size ?? "Not specified"}
- Budget: ${context.decision.budget != null ? context.decision.budget : "Not specified"}
- Time Horizon: ${context.decision.timeline ?? "Not specified"}
- Success Definition: ${context.decision.success_definition ?? "Not specified"}
`;

  const maxAttempts = 3;
  let lastError: unknown = null;
  const FALLBACK_MODEL = (process.env["GEMINI_FALLBACK_MODEL"] || "gemini-3.5-flash-lite").trim();

  const jsonSchema = zodToJsonSchemaCustom(AuvoraReportSchema);
  if (jsonSchema.type !== "object" || !jsonSchema.properties || !jsonSchema.properties.summary) {
    console.error("Generated JSON Schema is malformed.");
    throw new Error("Failed to generate a valid JSON Schema for Gemini.");
  }

  // Reserve global provider slot exactly ONCE per logical AI operation
  await reserveProviderRequest();

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let t_primary_start: number = 0;
    try {
      t_primary_start = performance.now();
      const response = await ai.models.generateContent({
        model,
        contents: userPrompt,
        config: {
          systemInstruction: AUVORA_SYSTEM_PROMPT,
          responseMimeType: "application/json",
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          responseSchema: jsonSchema as any,
        },
      });
      console.log(`[AI LATENCY] ${model} (primary): ${Math.round(performance.now() - t_primary_start)}ms (status: success)`);

      const t_validation_start = performance.now();
      const content = response.text;

      console.log(`[DEBUG AI RESPONSE] Model: ${model} (Primary)`);
      console.log(`[DEBUG AI RESPONSE] Length: ${content?.length ?? 0}`);
      try { if (content) console.log(`[DEBUG AI RESPONSE] Keys:`, Object.keys(JSON.parse(content))); } catch (e) { console.log(`[DEBUG AI RESPONSE] Invalid JSON:`, String(e)); }

      if (!content || content.trim() === "") {
        console.log(`[AI LATENCY] report-validation: ${Math.round(performance.now() - t_validation_start)}ms (status: failed)`);
        throw new Error("AI returned empty response content.");
      }

      const parsedJson = JSON.parse(content);
      const report = AuvoraReportSchema.parse(parsedJson);
      console.log(`[AI LATENCY] report-validation: ${Math.round(performance.now() - t_validation_start)}ms (status: success)`);

      return normalizeReportMetrics(report, context);
    } catch (err: unknown) {
      if (t_primary_start > 0 && !(err instanceof GlobalProviderQuotaExhaustedError) && !(err instanceof GlobalProviderGuardError) && !(err instanceof Error && err.message === "AI returned empty response content.") && !(err instanceof Error && err.name === "ZodError")) {
        console.log(`[AI LATENCY] ${model} (primary): ${Math.round(performance.now() - t_primary_start)}ms (status: failed)`);
        logGeminiError(model, err);
      }

      if (err instanceof GlobalProviderQuotaExhaustedError || err instanceof GlobalProviderGuardError) {
        throw err;
      }

      lastError = err;

      const isQuotaExhausted = isDailyQuotaExhaustionError(err);
      if (isQuotaExhausted) {
        console.warn("Primary model daily quota exhausted. Triggering fallback.");
        break;
      }

      const isTransient = isTransientGeminiError(err);
      if (isTransient && attempt < maxAttempts) {
        const baseDelay = attempt === 1 ? 2000 : 5000;
        const jitter = Math.floor(Math.random() * (attempt === 1 ? 500 : 1000));
        await sleep(baseDelay + jitter);
        continue;
      }

      break;
    }
  }

  const needsFallback = isTransientGeminiError(lastError) || isDailyQuotaExhaustionError(lastError);

  let t_fallback_start: number = 0;
  if (needsFallback) {
    try {
      console.warn("Attempting fallback model:", FALLBACK_MODEL);

      t_fallback_start = performance.now();
      const fallbackResponse = await ai.models.generateContent({
        model: FALLBACK_MODEL,
        contents: userPrompt,
        config: {
          systemInstruction: AUVORA_SYSTEM_PROMPT,
          responseMimeType: "application/json",
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          responseSchema: jsonSchema as any,
        },
      });
      console.log(`[AI LATENCY] ${FALLBACK_MODEL} (fallback): ${Math.round(performance.now() - t_fallback_start)}ms (status: success)`);

      const t_fb_validation_start = performance.now();
      const fallbackContent = fallbackResponse.text;

      console.log(`[DEBUG AI RESPONSE] Model: ${FALLBACK_MODEL} (Fallback)`);
      console.log(`[DEBUG AI RESPONSE] Length: ${fallbackContent?.length ?? 0}`);
      try { if (fallbackContent) console.log(`[DEBUG AI RESPONSE] Keys:`, Object.keys(JSON.parse(fallbackContent))); } catch (e) { console.log(`[DEBUG AI RESPONSE] Invalid JSON:`, String(e)); }

      if (!fallbackContent || fallbackContent.trim() === "") {
        console.log(`[AI LATENCY] report-validation: ${Math.round(performance.now() - t_fb_validation_start)}ms (status: failed)`);
        throw new Error("AI returned empty response content.");
      }

      let cleanedContent = fallbackContent.trim();
      const match = cleanedContent.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
      if (match && match[1]) {
        cleanedContent = match[1].trim();
      }

      const fallbackParsedJson = JSON.parse(cleanedContent);
      const fallbackReport = AuvoraReportSchema.parse(fallbackParsedJson);
      console.log(`[AI LATENCY] report-validation: ${Math.round(performance.now() - t_fb_validation_start)}ms (status: success)`);

      console.warn("Fallback model succeeded.");
      return normalizeReportMetrics(fallbackReport, context);
    } catch (fallbackErr: unknown) {
      if (t_fallback_start > 0 && !(fallbackErr instanceof GlobalProviderQuotaExhaustedError) && !(fallbackErr instanceof GlobalProviderGuardError) && !(fallbackErr instanceof Error && fallbackErr.message === "AI returned empty response content.") && !(fallbackErr instanceof Error && fallbackErr.name === "ZodError")) {
        console.log(`[AI LATENCY] ${FALLBACK_MODEL} (fallback): ${Math.round(performance.now() - t_fallback_start)}ms (status: failed)`);
        logGeminiError(FALLBACK_MODEL, fallbackErr);
      }
      if (fallbackErr instanceof GlobalProviderQuotaExhaustedError || fallbackErr instanceof GlobalProviderGuardError) {
        throw fallbackErr;
      }
      console.error("Fallback model failed.");
      lastError = fallbackErr;
    }
  }

  if (lastError instanceof Error) {
    throw new Error(`AI Analysis Execution Failed: ${lastError.message}`);
  }
  throw new Error("AI Analysis Execution Failed with an unknown error.");
}

export async function runAuvoraReplay(
  context: NormalizedReplayContext
): Promise<AuvoraReplayData> {
  const { ai, model } = getGeminiClient();

  const userPrompt = `
Please audit prediction alignment for the following decision:

1. ORIGINAL DECISION METADATA:
- Title: ${context.decision.title}
- Description: ${context.decision.description}
- Success Definition: ${context.decision.success_definition ?? "Not specified"}
- Time Horizon: ${context.decision.timeline ?? "Not specified"}

2. ORIGINAL AUVORA ANALYSIS (BASELINE PREDICTIONS):
- Key Assumptions: ${JSON.stringify(context.original_analysis.assumptions, null, 2)}
- Evidence Gaps: ${JSON.stringify(context.original_analysis.evidence_gaps, null, 2)}
- Blind Spots: ${JSON.stringify(context.original_analysis.blind_spots, null, 2)}
- Key Risks: ${JSON.stringify(context.original_analysis.risks, null, 2)}
- Scenarios: ${JSON.stringify(context.original_analysis.scenarios, null, 2)}
- Final Stress-test Reasoning: ${JSON.stringify(context.original_analysis.final_stress_test, null, 2)}

3. REAL-WORLD RECORDED OUTCOME (USER-REPORTED GROUND TRUTH):
- Status: ${context.recorded_outcome.outcome_status}
- What Actually Happened: ${context.recorded_outcome.what_happened}
- What Surprised You: ${context.recorded_outcome.what_surprised_you}
- Recorded Date: ${context.recorded_outcome.recorded_at}
`;

  const maxAttempts = 3;
  let lastError: unknown = null;
  const FALLBACK_MODEL = (process.env["GEMINI_FALLBACK_MODEL"] || "gemini-3.5-flash-lite").trim();
  const jsonSchema = zodToJsonSchemaCustom(AuvoraReplaySchema);

  await reserveProviderRequest();

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: userPrompt,
        config: {
          systemInstruction: AUVORA_REPLAY_SYSTEM_PROMPT,
          responseMimeType: "application/json",
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          responseSchema: jsonSchema as any,
        },
      });

      const content = response.text;
      if (!content || content.trim() === "") {
        throw new Error("AI returned empty replay response content.");
      }

      const parsedJson = JSON.parse(content);
      const replay = AuvoraReplaySchema.parse(parsedJson);

      return replay;
    } catch (err: unknown) {
      if (err instanceof GlobalProviderQuotaExhaustedError || err instanceof GlobalProviderGuardError) {
        throw err;
      }

      lastError = err;

      const isTransient = isTransientGeminiError(err);
      if (isTransient && attempt < maxAttempts) {
        const baseDelay = attempt === 1 ? 2000 : 5000;
        const jitter = Math.floor(Math.random() * (attempt === 1 ? 500 : 1000));
        await sleep(baseDelay + jitter);
        continue;
      }

      break;
    }
  }

  const needsFallback = isTransientGeminiError(lastError) || isDailyQuotaExhaustionError(lastError);

  if (needsFallback) {
    try {
      console.warn("Attempting fallback model:", FALLBACK_MODEL);

      const fallbackResponse = await ai.models.generateContent({
        model: FALLBACK_MODEL,
        contents: userPrompt,
        config: {
          systemInstruction: AUVORA_REPLAY_SYSTEM_PROMPT,
          responseMimeType: "application/json",
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          responseSchema: jsonSchema as any,
        },
      });

      const fallbackContent = fallbackResponse.text;
      if (!fallbackContent || fallbackContent.trim() === "") {
        throw new Error("AI returned empty replay response content.");
      }

      const fallbackParsedJson = JSON.parse(fallbackContent);
      const fallbackReplay = AuvoraReplaySchema.parse(fallbackParsedJson);

      console.warn("Fallback model succeeded.");
      return fallbackReplay;
    } catch (fallbackErr: unknown) {
      if (fallbackErr instanceof GlobalProviderQuotaExhaustedError || fallbackErr instanceof GlobalProviderGuardError) {
        throw fallbackErr;
      }
      console.error("Fallback model failed.");
      lastError = fallbackErr;
    }
  }

  if (isTransientGeminiError(lastError) || isDailyQuotaExhaustionError(lastError)) {
    throw new GlobalProviderQuotaExhaustedError();
  }

  if (lastError instanceof Error) {
    throw new Error(`AI Replay Execution Failed: ${lastError.message}`);
  }
  throw new Error("AI Replay Execution Failed with an unknown error.");
}

export async function runAuvoraPatternAnalysis(
  input: NormalizedPatternInput
): Promise<AuvoraPatternReportData> {
  const { ai, model } = getGeminiClient();

  const userPrompt = `
Please analyze historical decision patterns across the following dataset of ${input.total_eligible_decisions} decisions:

HISTORICAL DECISION DATASET:
${JSON.stringify(input, null, 2)}
`;

  try {
    await reserveProviderRequest();
    const response = await ai.models.generateContent({
      model,
      contents: userPrompt,
      config: {
        systemInstruction: AUVORA_PATTERN_SYSTEM_PROMPT,
        responseMimeType: "application/json",
      },
    });

    const content = response.text;
    if (!content || content.trim() === "") {
      throw new Error("AI returned empty pattern report content.");
    }

    const parsedJson = JSON.parse(content);
    const patternReport = AuvoraPatternReportSchema.parse(parsedJson);

    return patternReport;
  } catch (err: unknown) {
    if (err instanceof GlobalProviderQuotaExhaustedError || err instanceof GlobalProviderGuardError) {
      throw err;
    }
    if (err instanceof Error) {
      throw new Error(`AI Pattern Analysis Execution Failed: ${err.message}`);
    }
    throw new Error("AI Pattern Analysis Execution Failed with an unknown error.");
  }
}

/**
 * Pre-analysis clarification gate: evaluates whether a proposed decision contains
 * enough clear context to perform a responsible stress-test, or whether targeted
 * clarification questions should be asked before committing to a full report.
 *
 * NOTE: This check does NOT reserve a user monthly analysis slot.
 */
export async function evaluateDecisionReadiness(
  context: NormalizedDecisionContext,
  timeoutMs = 15000
): Promise<DecisionReadinessData> {
  const { ai, model } = getGeminiClient();

  const userPrompt = `
Please evaluate whether the following decision has sufficient clarity and context for a strategic stress-test:

DECISION METADATA & CONTEXT:
- Title: ${context.decision.title}
- Description: ${context.decision.description}
- Industry: ${context.decision.industry ?? "Not specified"}
- Company Size: ${context.decision.company_size ?? "Not specified"}
- Budget: ${context.decision.budget != null ? context.decision.budget : "Not specified"}
- Time Horizon: ${context.decision.timeline ?? "Not specified"}
- Success Definition: ${context.decision.success_definition ?? "Not specified"}
`;

  const jsonSchema = zodToJsonSchemaCustom(DecisionReadinessSchema);
  const abortController = new AbortController();
  const timeoutId = setTimeout(() => {
    abortController.abort();
  }, timeoutMs);

  try {
    const response = await ai.models.generateContent({
      model,
      contents: userPrompt,
      config: {
        systemInstruction: AUVORA_READINESS_SYSTEM_PROMPT,
        responseMimeType: "application/json",
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        responseSchema: jsonSchema as any,
        abortSignal: abortController.signal,
      },
    });

    clearTimeout(timeoutId);

    const content = response.text;
    if (!content || content.trim() === "") {
      throw new Error("AI returned empty readiness content.");
    }

    let cleanedContent = content.trim();
    const match = cleanedContent.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
    if (match && match[1]) {
      cleanedContent = match[1].trim();
    }

    const parsedJson = JSON.parse(cleanedContent);
    const parsedData = DecisionReadinessSchema.parse(parsedJson);

    // If is_ready is true, enforce empty questions
    if (parsedData.is_ready) {
      return {
        is_ready: true,
        reason: parsedData.reason || "Decision context is clear and sufficient.",
        clarification_questions: [],
      };
    }

    // If is_ready is false, ensure we have at least 1 and at most 3 questions
    const validQuestions = (parsedData.clarification_questions || []).slice(0, 3);
    if (validQuestions.length === 0) {
      return {
        is_ready: true,
        reason: parsedData.reason || "Context is sufficient for analysis.",
        clarification_questions: [],
      };
    }

    return {
      is_ready: false,
      reason: parsedData.reason || "Material uncertainties require clarification.",
      clarification_questions: validQuestions,
    };
  } catch (err: unknown) {
    clearTimeout(timeoutId);

    // 1. Unconditionally rethrow provider-level failures, timeouts, and auth errors.
    // These indicate upstream infrastructure / quota / network failures, NOT an evaluation that the decision is ready.
    const isTimeout =
      abortController.signal.aborted ||
      (err instanceof Error && (err.name === "AbortError" || err.message.toLowerCase().includes("aborted") || err.message.toLowerCase().includes("timeout")));
    const isQuota = isDailyQuotaExhaustionError(err);
    const isTransient = isTransientGeminiError(err);
    const isAuth = isAuthGeminiError(err);

    if (isQuota || isTransient) {
      logGeminiError(model, err);
      const FALLBACK_MODEL = (process.env["GEMINI_FALLBACK_MODEL"] || "gemini-3.5-flash-lite").trim();
      console.warn(`[Readiness Gate] Primary model ${model} unavailable (${isQuota ? "quota" : "transient"}). Attempting fallback: ${FALLBACK_MODEL}`);

      const fbAbortController = new AbortController();
      const fbTimeoutId = setTimeout(() => {
        fbAbortController.abort();
      }, timeoutMs);

      try {
        const fbResponse = await ai.models.generateContent({
          model: FALLBACK_MODEL,
          contents: userPrompt,
          config: {
            systemInstruction: AUVORA_READINESS_SYSTEM_PROMPT,
            responseMimeType: "application/json",
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            responseSchema: jsonSchema as any,
            abortSignal: fbAbortController.signal,
          },
        });

        clearTimeout(fbTimeoutId);

        const fbContent = fbResponse.text;
        if (!fbContent || fbContent.trim() === "") {
          throw new Error("AI returned empty readiness fallback content.");
        }

        let cleanedFbContent = fbContent.trim();
        const fbMatch = cleanedFbContent.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
        if (fbMatch && fbMatch[1]) {
          cleanedFbContent = fbMatch[1].trim();
        }

        const parsedFbJson = JSON.parse(cleanedFbContent);
        const parsedFbData = DecisionReadinessSchema.parse(parsedFbJson);

        if (parsedFbData.is_ready) {
          return {
            is_ready: true,
            reason: parsedFbData.reason || "Decision context is clear and sufficient.",
            clarification_questions: [],
          };
        }

        const validFbQuestions = (parsedFbData.clarification_questions || []).slice(0, 3);
        if (validFbQuestions.length === 0) {
          return {
            is_ready: true,
            reason: parsedFbData.reason || "Context is sufficient for analysis.",
            clarification_questions: [],
          };
        }

        return {
          is_ready: false,
          reason: parsedFbData.reason || "Material uncertainties require clarification.",
          clarification_questions: validFbQuestions,
        };
      } catch (fbErr: unknown) {
        clearTimeout(fbTimeoutId);
        logGeminiError(FALLBACK_MODEL, fbErr);
        throw fbErr;
      }
    }

    if (isTimeout || isAuth) {
      logGeminiError(model, err);
      throw err;
    }

    // 2. Safe parsing / schema irregularities fallback:
    // If provider succeeded and returned content but formatting/schema parsing failed,
    // do NOT block the user permanently; fallback to ready with clear diagnostic reason.
    console.error("[Readiness Gate Warning] Fallback to ready triggered due to response parsing irregularity:", err);
    return {
      is_ready: true,
      reason: "Readiness gate evaluation bypassed due to response format; proceeding to standard analysis.",
      clarification_questions: [],
    };
  }
}
