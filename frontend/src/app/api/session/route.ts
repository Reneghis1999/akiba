import { NextResponse, type NextRequest } from "next/server";

import { parseErrorPayload } from "@/lib/api-error";
import { readBody } from "@/lib/server/body";
import { API_PREFIX, getApiOrigin } from "@/lib/server/config";
import { CLIENT_ADDRESS_HEADER, clientAddress } from "@/lib/server/client-address";
import { isSameOrigin } from "@/lib/server/csrf";
import { bffError } from "@/lib/server/errors";
import {
  REFRESH_COOKIE,
  UPSTREAM_TIMEOUT_MS,
  clearSessionCookies,
  revokeRefreshToken,
  setSessionCookies,
} from "@/lib/server/session";
import type { LoginResponse } from "@/types/api";

export const dynamic = "force-dynamic";

/**
 * POST /api/session — log in.
 * Forwards credentials to `POST /api/v1/auth/login/`, keeps the JWT pair in
 * httpOnly cookies and returns only the public user summary to the browser.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return bffError(403, "forbidden", "Origine de la requête refusée.");
  const origin = getApiOrigin();
  if (!origin) return bffError(503, "api_unconfigured");

  const raw = await readBody(request);
  if (raw === null) return bffError(413, "validation", "Requête trop volumineuse.");
  let body: { email?: unknown; password?: unknown } | null;
  try {
    body = JSON.parse(raw);
  } catch {
    return bffError(400, "validation", "Requête invalide.");
  }
  if (typeof body?.email !== "string" || typeof body.password !== "string") {
    return bffError(400, "validation", "Email et mot de passe requis.");
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${origin}${API_PREFIX}/auth/login/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", [CLIENT_ADDRESS_HEADER]: clientAddress(request) },
      body: JSON.stringify({ email: body.email, password: body.password }),
      cache: "no-store",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch {
    return bffError(502, "api_unreachable");
  }

  const isJson = upstream.headers.get("content-type")?.includes("application/json");
  if (upstream.status === 404 && !isJson) {
    return bffError(404, "endpoint_unavailable");
  }

  const payload: unknown = isJson ? await upstream.json() : null;

  if (!upstream.ok) {
    const { message, fieldErrors } = parseErrorPayload(payload);
    // Login failures are passed through as-is, but never as "session expired".
    return NextResponse.json(
      { detail: message ?? "Connexion refusée.", ...fieldErrors },
      { status: upstream.status === 401 ? 400 : upstream.status },
    );
  }

  const data = payload as Partial<LoginResponse> | null;
  if (!data || typeof data.access !== "string" || typeof data.refresh !== "string") {
    return bffError(502, "server", "Le serveur AKIBA a donné une réponse inattendue. Réessayez.");
  }

  const response = NextResponse.json({ user: data.user ?? null });
  setSessionCookies(response, { access: data.access, refresh: data.refresh });
  return response;
}

/** GET /api/session — does the browser hold a (refreshable) session? */
export async function GET(request: NextRequest) {
  return NextResponse.json({ authenticated: request.cookies.has(REFRESH_COOKIE) });
}

/** DELETE /api/session — log out: blacklist the refresh token on Django, then clear cookies. */
export async function DELETE(request: NextRequest) {
  if (!isSameOrigin(request)) return bffError(403, "forbidden", "Origine de la requête refusée.");
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  if (refresh) await revokeRefreshToken(refresh);
  const response = NextResponse.json({ ok: true });
  clearSessionCookies(response);
  return response;
}
