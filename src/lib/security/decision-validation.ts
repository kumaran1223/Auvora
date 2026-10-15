/**
 * Validation result for decision input quality.
 */
export interface DecisionValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Calculates the Shannon entropy of a string (in bits per character).
 * Low entropy indicates repetitive patterns (e.g., "aaaaa", "abcabcabc").
 */
function calculateEntropy(str: string): number {
  if (!str || str.length === 0) return 0;
  const frequencies = new Map<string, number>();
  for (const char of str) {
    frequencies.set(char, (frequencies.get(char) || 0) + 1);
  }
  let entropy = 0;
  const len = str.length;
  for (const count of frequencies.values()) {
    const p = count / len;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

/**
 * Checks whether a token represents a legitimate technical identifier, URL, or hash.
 */
function isTechnicalOrUrlToken(token: string): boolean {
  // URLs or file paths
  if (/^(https?:\/\/|www\.|\/|\.{1,2}\/|[a-zA-Z]:\\)/i.test(token)) {
    return true;
  }
  // Hex hashes or Git commit SHAs (at least 7 hex chars)
  if (/^[0-9a-fA-F]{7,64}$/.test(token)) {
    return true;
  }
  // Package names or technical identifiers with separators (e.g., @org/package-name, kubernetes.io/ingress)
  if (/^@?[a-zA-Z0-9_-]+([./_:][a-zA-Z0-9_-]+)+$/.test(token)) {
    return true;
  }
  // CamelCase or PascalCase compound identifiers (e.g., MicrofrontendArchitectureConfig)
  if (/^[A-Z][a-z0-9]+([A-Z][a-z0-9]+)+$/.test(token)) {
    return true;
  }
  return false;
}

/**
 * Checks if a string contains keyboard smashing or meaningless character sequences.
 * Works across scripts (Latin, Cyrillic, CJK, etc.) without hardcoding an English-only dictionary.
 */
function isGibberish(text: string): boolean {
  const clean = text.trim();
  if (clean.length === 0) return true;

  // 1. Extreme repetitive single characters: "aaaaaaaaaa", "......", "!!!!!!"
  if (/^(.)\1{4,}$/u.test(clean.replace(/\s+/g, ""))) {
    return true;
  }

  // 2. Short repeating n-grams across the entire text: e.g. "asdfasdfasdf", "ha ha ha ha ha"
  // Ensure we check exact repeating loops only when the string consists entirely of that loop
  const noSpace = clean.replace(/\s+/g, "").toLowerCase();
  for (let patternLen = 2; patternLen <= 4; patternLen++) {
    if (noSpace.length >= patternLen * 3) {
      const pattern = noSpace.slice(0, patternLen);
      const regex = new RegExp(`^(${pattern}){3,}$`);
      if (regex.test(noSpace)) {
        return true;
      }
    }
  }

  // 3. Very low entropy for non-trivial length (e.g. repetitive characters across text)
  if (noSpace.length >= 12 && calculateEntropy(noSpace) < 1.6) {
    return true;
  }

  // 4. Token-based checks (splitting by whitespace or punctuation including CJK punctuation)
  const tokens = clean
    .split(/[\s,.;:!?/\\|()[\]{}'"\-\u3000-\u303f\uff00-\uffef]+/)
    .filter((t) => t.length > 0);

  if (tokens.length === 0) return true;

  // For Latin-script tokens: check for extreme unspaced consonant clusters
  // Standard languages (even Polish/Czech) rarely exceed 6-7 consecutive consonants
  const extremeConsonantsRegex = /[bcdfghjklmnpqrstvwxyz]{8,}/i;
  const cjkCharRegex = /[\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff\uac00-\ud7af]/;
  let suspiciousTokenCount = 0;
  let totalEvaluatedTokens = 0;

  for (const token of tokens) {
    // Skip legitimate URLs, hashes, technical paths, and compound identifiers
    if (isTechnicalOrUrlToken(token)) {
      continue;
    }

    // Skip tokens containing non-spaced Asian scripts (Han, Hiragana, Katakana, Hangul)
    // as non-spaced ideographic clauses naturally form long uninterrupted strings without spaces
    if (cjkCharRegex.test(token)) {
      continue;
    }

    totalEvaluatedTokens++;

    // Unusually long single Latin/alphabetic word with no spaces and no technical punctuation
    if (token.length > 30) {
      suspiciousTokenCount++;
      continue;
    }

    if (extremeConsonantsRegex.test(token)) {
      suspiciousTokenCount++;
    }
  }

  // If majority of evaluated non-technical tokens are suspicious, it is gibberish
  if (totalEvaluatedTokens > 0 && suspiciousTokenCount / totalEvaluatedTokens >= 0.5) {
    return true;
  }

  return false;
}

/**
 * Counts words or semantic segments in a text string.
 * Handles whitespace-delimited languages and non-spaced languages (Chinese, Japanese, etc.)
 * using Intl.Segmenter where supported, falling back to Unicode block detection.
 */
function countSemanticUnits(text: string): number {
  const clean = text.trim();
  if (!clean) return 0;

  // If Intl.Segmenter is available (Node.js 16+, modern browsers)
  interface WordSegmentData {
    segment: string;
    index: number;
    input: string;
    isWordLike?: boolean;
  }

  interface TextSegmenter {
    segment(input: string): Iterable<WordSegmentData>;
  }

  interface SegmenterConstructor {
    new (locales?: string | string[], options?: { granularity?: "grapheme" | "word" | "sentence" }): TextSegmenter;
  }

  const intlWithSegmenter = Intl as unknown as { Segmenter?: SegmenterConstructor };
  if (typeof intlWithSegmenter.Segmenter === "function") {
    try {
      const segmenter = new intlWithSegmenter.Segmenter(undefined, { granularity: "word" });
      const segments = Array.from(segmenter.segment(clean));
      const wordSegments = segments.filter((s) => Boolean(s.isWordLike));
      return wordSegments.length;
    } catch {
      // Fallback below if segmenter encounters any runtime issue
    }
  }

  // Whitespace-based words
  const spaceTokens = clean.split(/\s+/).filter(Boolean);

  // Check for CJK characters (Han, Hiragana, Katakana, Hangul)
  // Each CJK character carries significant semantic weight (often 1 character = 1 morpheme/word)
  const cjkChars = clean.match(/[\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff\uac00-\ud7af]/g) || [];

  if (cjkChars.length >= 6) {
    // Estimate word count for non-spaced Asian text (roughly 2 characters per word)
    return Math.max(spaceTokens.length, Math.floor(cjkChars.length / 2));
  }

  return spaceTokens.length;
}

/**
 * Validates decision title and description before persistence or AI consumption.
 * Ensures the decision is sufficiently articulated to produce a meaningful strategic analysis.
 */
export function validateDecisionContent(
  title: string | null | undefined,
  description: string | null | undefined
): DecisionValidationResult {
  const trimmedTitle = (title ?? "").trim();
  const trimmedDescription = (description ?? "").trim();

  // Basic presence
  if (!trimmedTitle || !trimmedDescription) {
    return {
      valid: false,
      error: "Title and description are required fields.",
    };
  }

  // Length constraints
  if (trimmedTitle.length < 5) {
    return {
      valid: false,
      error: "Decision title is too short. Please provide a clear title (at least 5 characters).",
    };
  }

  if (trimmedDescription.length < 20) {
    return {
      valid: false,
      error:
        "Please provide more context. Auvora needs at least a few sentences (minimum 20 characters) describing the choices, objectives, and constraints to perform a meaningful stress-test.",
    };
  }

  // Gibberish / keyboard mash detection (run before semantic units to flag unrecognizable input immediately)
  if (isGibberish(trimmedTitle)) {
    return {
      valid: false,
      error: "The decision title appears to be random or unrecognizable text. Please enter a valid decision title.",
    };
  }

  if (isGibberish(trimmedDescription)) {
    return {
      valid: false,
      error:
        "The decision description appears to contain random or unrecognized text. Please describe the core decision, options, and key considerations in clear language.",
    };
  }

  // Meaningful substance checks (supports both spaced and non-spaced languages)
  const descWordCount = countSemanticUnits(trimmedDescription);

  if (descWordCount < 3) {
    return {
      valid: false,
      error:
        "Please elaborate on your decision. A description with only one or two words does not provide enough strategic context for analysis.",
    };
  }

  return { valid: true };
}
