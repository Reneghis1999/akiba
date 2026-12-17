import "server-only";

import type { NextRequest } from "next/server";

/**
 * CSRF guard for cookie-authenticated mutations.
 * Session cookies are SameSite=Lax, and every state-changing call must also
 * come from this very origin: the Origin header (sent by browsers on POST/PATCH/DELETE)
 * must match the host, and Sec-Fetch-Site must not be cross-site.
 */
export function isSameOrigin(request: NextRequest): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return false;
  const origin = request.headers.get("origin");
  if (!origin) return site === "same-origin";
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
