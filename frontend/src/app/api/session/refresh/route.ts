import { NextResponse, type NextRequest } from "next/server";

import { isSameOrigin } from "@/lib/server/csrf";
import { bffError } from "@/lib/server/errors";
import { REFRESH_COOKIE, clearSessionCookies, refreshTokens, setSessionCookies } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/**
 * POST /api/session/refresh — renews the access token from the refresh cookie.
 * The browser calls it once when the API answers `access_expired`, then retries.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return bffError(403, "forbidden", "Origine de la requête refusée.");
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!refresh) return bffError(401, "session_expired", "Votre session a expiré. Reconnectez-vous.");

  const result = await refreshTokens(refresh);
  if (result.ok) {
    const response = NextResponse.json({ ok: true });
    setSessionCookies(response, result);
    return response;
  }
  if (result.reason === "unreachable") return bffError(502, "api_unreachable", "Le serveur AKIBA ne répond pas.");
  if (result.reason === "unconfigured") return bffError(503, "api_unconfigured", "L'adresse de l'API AKIBA n'est pas configurée.");
  const response = bffError(
    401,
    "session_expired",
    result.reason === "inactive" ? "Ce compte a été désactivé." : "Votre session a expiré. Reconnectez-vous.",
  );
  clearSessionCookies(response);
  return response;
}
