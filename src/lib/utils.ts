import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function getSafeRedirectUrl(url: string | null | undefined, fallback = "/dashboard"): string {
  if (!url || typeof url !== "string") return fallback;
  
  try {
    const parsed = new URL(url, "http://localhost");
    if (parsed.hostname !== "localhost") {
      return fallback;
    }

    if (!url.startsWith("/") || url.startsWith("//") || url.startsWith("/\\")) {
      return fallback;
    }

    if (/[\x00-\x1F\x7F]/.test(url)) {
      return fallback;
    }

    return url;
  } catch {
    return fallback;
  }
}

/**
 * Normalizes probability and confidence values to a standard 0–100 integer percentage scale.
 *
 * Convention:
 * - Canonical scale: integers from 0 to 100 (e.g., 0 = 0%, 15 = 15%, 60 = 60%, 85 = 85%, 100 = 100%).
 * - Legacy decimal scale: fractional numbers strictly between 0 and 1 (0 < val < 1, e.g., 0.15, 0.60, 0.85)
 *   represent decimal proportions and are scaled by 100 (0.15 -> 15, 0.60 -> 60, 0.85 -> 85).
 * - Boundary disambiguation for 0, 1, and 100:
 *   - 0 evaluates unambiguously to 0 (0%).
 *   - 1 in the canonical integer scale represents 1 (1%). Low-probability events (1% risk) are preserved as 1%
 *     rather than being erroneously inflated to 100%. Values representing 100% must be represented as 100.
 *   - 100 evaluates to 100 (100%).
 *   - Any value < 0 is clamped to 0; any value > 100 is clamped to 100.
 */
export function normalizePercentage(val: number | null | undefined): number {
  if (val == null || typeof val !== "number" || isNaN(val)) {
    return 0;
  }
  if (val <= 0) {
    return 0;
  }
  // Fractional decimal strictly in (0, 1) -> scale by 100
  if (val > 0 && val < 1) {
    return Math.min(100, Math.max(0, Math.round(val * 100)));
  }
  // Integer or >= 1 scale -> clamp to [0, 100] and round
  return Math.min(100, Math.max(0, Math.round(val)));
}

/**
 * Formats a normalized percentage as a display string (e.g., "85%").
 */
export function formatPercentage(val: number | null | undefined): string {
  return `${normalizePercentage(val)}%`;
}

