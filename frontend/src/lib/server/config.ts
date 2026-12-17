import "server-only";

/**
 * Resolves the Django API origin, server side only.
 *
 * Production never falls back to localhost: if no URL is configured
 * the BFF answers 503 `api_unconfigured` and the UI says so.
 */
export function getApiOrigin(): string | null {
  const raw = process.env.AKIBA_API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "";
  const configured = raw.trim().replace(/\/+$/, "");
  if (configured) return configured;
  if (process.env.NODE_ENV !== "production") return "http://127.0.0.1:8000";
  return null;
}

export const API_PREFIX = "/api/v1";
