import { NextResponse, type NextRequest } from "next/server";

import { parseErrorPayload } from "@/lib/api-error";
import { API_PREFIX, getApiOrigin } from "@/lib/server/config";
import { bffError } from "@/lib/server/errors";
import { REFRESH_COOKIE, clearSessionCookies, setSessionCookies } from "@/lib/server/session";
import type { LoginResponse } from "@/types/api";

export const dynamic = "force-dynamic";

/**
 * POST /api/session — log in.
 * Forwards credentials to `POST /api/v1/auth/login/`, keeps the JWT pair in
 * httpOnly cookies and returns only the public user summary to the browser.
 */
export async function POST(request: NextRequest) {
  const origin = getApiOrigin();
  if (!origin) return bffError(503, "api_unconfigured", "L'adresse de l'API AKIBA n'est pas configurée.");

  let body: { email?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return bffError(400, "validation", "Requête invalide.");
  }
  if (typeof body.email !== "string" || typeof body.password !== "string") {
    return bffError(400, "validation", "Email et mot de passe requis.");
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${origin}${API_PREFIX}/auth/login/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email: body.email, password: body.password }),
      cache: "no-store",
    });
  } catch {
    return bffError(502, "api_unreachable", "Le serveur AKIBA ne répond pas.");
  }

  const isJson = upstream.headers.get("content-type")?.includes("application/json");
  if (upstream.status === 404 && !isJson) {
    return bffError(404, "endpoint_unavailable", "L'endpoint d'authentification /api/v1/auth/login/ n'existe pas encore sur le backend.");
  }

  const payload: unknown = isJson ? await upstream.json() : null;

  if (!upstream.ok) {
    const { message, fieldErrors } = parseErrorPayload(payload);
    return NextResponse.json(
      { detail: message ?? "Connexion refusée.", ...fieldErrors },
      { status: upstream.status === 401 ? 401 : upstream.status },
    );
  }

  const data = payload as Partial<LoginResponse> | null;
  if (!data || typeof data.access !== "string" || typeof data.refresh !== "string") {
    return bffError(502, "server", "Réponse d'authentification inattendue du backend.");
  }

  const response = NextResponse.json({ user: data.user ?? null });
  setSessionCookies(response, { access: data.access, refresh: data.refresh });
  return response;
}

/** GET /api/session — does the browser hold a (refreshable) session? */
export async function GET(request: NextRequest) {
  return NextResponse.json({ authenticated: request.cookies.has(REFRESH_COOKIE) });
}

/**
 * DELETE /api/session — log out.
 * The reference backend exposes no token blacklist endpoint, so logout
 * clears the cookies; the refresh token expires on its own (1 day).
 */
export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  clearSessionCookies(response);
  return response;
}
