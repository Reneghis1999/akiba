import { NextResponse, type NextRequest } from "next/server";

import { API_PREFIX, getApiOrigin } from "@/lib/server/config";
import { bffError } from "@/lib/server/errors";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  clearSessionCookies,
  refreshTokens,
  setSessionCookies,
} from "@/lib/server/session";

export const dynamic = "force-dynamic";

/**
 * Authenticated pass-through to the Django API: /api/backend/<path> → /api/v1/<path>/
 * The browser never sees the JWT; it is attached here from httpOnly cookies.
 */

const ALLOWED_ROOTS = new Set(["clients", "wallets", "transactions", "dashboard", "users", "auth"]);
const ALLOWED_AUTH = new Set(["me"]);
const SEGMENT = /^[A-Za-z0-9_-]+$/;

type Ctx = { params: Promise<{ path: string[] }> };

async function handle(request: NextRequest, ctx: Ctx, method: "GET" | "POST" | "PATCH") {
  const origin = getApiOrigin();
  if (!origin) return bffError(503, "api_unconfigured", "L'adresse de l'API AKIBA n'est pas configurée sur ce déploiement.");

  const { path } = await ctx.params;
  const [root, second] = path;
  if (!root || !ALLOWED_ROOTS.has(root) || !path.every((s) => SEGMENT.test(s))) {
    return bffError(404, "not_found", "Route inconnue.");
  }
  if (root === "auth" && (!second || !ALLOWED_AUTH.has(second) || path.length > 2)) {
    return bffError(404, "not_found", "Route inconnue.");
  }

  let access = request.cookies.get(ACCESS_COOKIE)?.value;
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!access && !refresh) return bffError(401, "session_expired", "Votre session a expiré. Reconnectez-vous.");

  const target = `${origin}${API_PREFIX}/${path.join("/")}/${request.nextUrl.search}`;
  const body = method === "GET" ? undefined : await request.text();

  let rotated: { access: string; refresh?: string } | null = null;

  if (!access && refresh) {
    const result = await refreshTokens(refresh);
    if (!result.ok) return expired(result.reason);
    rotated = result;
    access = result.access;
  }

  const send = (token: string) =>
    fetch(target, {
      method,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body,
      cache: "no-store",
    });

  let upstream: Response;
  try {
    upstream = await send(access!);
    if (upstream.status === 401 && refresh && !rotated) {
      const result = await refreshTokens(refresh);
      if (!result.ok) return expired(result.reason);
      rotated = result;
      upstream = await send(result.access);
    }
  } catch {
    return bffError(502, "api_unreachable", "Le serveur AKIBA ne répond pas.");
  }

  const contentType = upstream.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");

  let response: NextResponse;
  if (upstream.status === 404 && !isJson) {
    // Django's own 404 page: the URL pattern does not exist (yet).
    response = bffError(
      404,
      "endpoint_unavailable",
      `L'endpoint ${API_PREFIX}/${path.join("/")}/ n'est pas exposé par le backend.`,
    );
  } else if (upstream.status === 401) {
    response = bffError(401, "session_expired", "Votre session a expiré. Reconnectez-vous.");
    clearSessionCookies(response);
    return response;
  } else if (!isJson && upstream.status >= 500) {
    response = bffError(upstream.status, "server", "Le serveur AKIBA a rencontré une erreur.");
  } else {
    const text = await upstream.text();
    response = new NextResponse(text || null, {
      status: upstream.status,
      headers: { "Content-Type": isJson ? "application/json" : "text/plain; charset=utf-8" },
    });
  }

  if (rotated) setSessionCookies(response, rotated);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

function expired(reason: "expired" | "unreachable" | "unconfigured") {
  if (reason === "unreachable") return bffError(502, "api_unreachable", "Le serveur AKIBA ne répond pas.");
  if (reason === "unconfigured") return bffError(503, "api_unconfigured", "L'adresse de l'API AKIBA n'est pas configurée.");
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
