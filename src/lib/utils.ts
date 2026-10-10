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

