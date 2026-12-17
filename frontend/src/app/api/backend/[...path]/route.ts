import { NextResponse, type NextRequest } from "next/server";

import { API_PREFIX, getApiOrigin } from "@/lib/server/config";
import { isSameOrigin } from "@/lib/server/csrf";
import { bffError } from "@/lib/server/errors";
import { ACCESS_COOKIE, REFRESH_COOKIE, UPSTREAM_TIMEOUT_MS, clearSessionCookies } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/**
 * Authenticated pass-through to the Django API: /api/backend/<path> → /api/v1/<path>/
 * The browser never sees the JWT; it is attached here from the httpOnly cookie.
 *
 * Renewal is deliberately NOT done here: when the access token is missing or
 * refused, the BFF answers 401 `access_expired` and the browser renews once
 * (single-flight, POST /api/session/refresh) before retrying. Parallel requests
 * therefore never race to spend the same rotating refresh token.
 */

const ALLOWED_ROOTS = new Set(["clients", "wallets", "transactions", "dashboard", "users", "auth"]);
const ALLOWED_AUTH = new Set(["me"]);
const SEGMENT = /^[A-Za-z0-9_-]+$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Ctx = { params: Promise<{ path: string[] }> };

async function handle(request: NextRequest, ctx: Ctx, method: "GET" | "POST" | "PATCH") {
  const origin = getApiOrigin();
  if (!origin) return bffError(503, "api_unconfigured", "L'adresse de l'API AKIBA n'est pas configurée sur ce déploiement.");
  if (method !== "GET" && !isSameOrigin(request)) return bffError(403, "forbidden", "Origine de la requête refusée.");

  const { path } = await ctx.params;
  const [root, second] = path;
  if (!root || !ALLOWED_ROOTS.has(root) || !path.every((s) => SEGMENT.test(s))) {
    return bffError(404, "not_found", "Route inconnue.");
  }
  if (root === "auth" && (!second || !ALLOWED_AUTH.has(second) || path.length > 2)) {
    return bffError(404, "not_found", "Route inconnue.");
  }

  const access = request.cookies.get(ACCESS_COOKIE)?.value;
  const hasRefresh = request.cookies.has(REFRESH_COOKIE);
  if (!access) return hasRefresh ? accessExpired() : sessionExpired();

  const headers: Record<string, string> = { Accept: "application/json", Authorization: `Bearer ${access}` };
  const body = method === "GET" ? undefined : await request.text();
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const idempotencyKey = request.headers.get("idempotency-key");
  if (idempotencyKey && UUID_RE.test(idempotencyKey)) headers["Idempotency-Key"] = idempotencyKey;

  let upstream: Response;
  try {
    upstream = await fetch(`${origin}${API_PREFIX}/${path.join("/")}/${request.nextUrl.search}`, {
      method,
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      return bffError(504, "timeout", "Le serveur AKIBA met trop de temps à répondre.");
    }
    return bffError(502, "api_unreachable", "Le serveur AKIBA ne répond pas.");
  }

  const isJson = (upstream.headers.get("content-type") ?? "").includes("application/json");

  let response: NextResponse;
  if (upstream.status === 401) {
    return hasRefresh ? accessExpired() : sessionExpired();
  } else if (upstream.status === 404 && !isJson) {
    response = bffError(404, "endpoint_unavailable", `L'endpoint ${API_PREFIX}/${path.join("/")}/ n'est pas exposé par le backend.`);
  } else if (!isJson && upstream.status >= 500) {
    response = bffError(upstream.status, "server", "Le serveur AKIBA a rencontré une erreur.");
  } else {
    const text = await upstream.text();
    response = new NextResponse(text || null, {
      status: upstream.status,
      headers: { "Content-Type": isJson ? "application/json" : "text/plain; charset=utf-8" },
    });
    const replayed = upstream.headers.get("idempotent-replayed");
    if (replayed) response.headers.set("Idempotent-Replayed", replayed);
  }

  response.headers.set("Cache-Control", "no-store");
  return response;
}

function accessExpired() {
  return bffError(401, "access_expired", "Votre session doit être renouvelée.");
}

function sessionExpired() {
  const response = bffError(401, "session_expired", "Votre session a expiré. Reconnectez-vous.");
  clearSessionCookies(response);
  return response;
}

export function GET(request: NextRequest, ctx: Ctx) {
  return handle(request, ctx, "GET");
}

export function POST(request: NextRequest, ctx: Ctx) {
  return handle(request, ctx, "POST");
}

export function PATCH(request: NextRequest, ctx: Ctx) {
  return handle(request, ctx, "PATCH");
}
