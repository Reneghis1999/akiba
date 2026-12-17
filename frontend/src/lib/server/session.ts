import "server-only";

import type { NextResponse } from "next/server";

import { API_PREFIX, getApiOrigin } from "./config";

export const ACCESS_COOKIE = "akiba_access";
export const REFRESH_COOKIE = "akiba_refresh";

/** SimpleJWT lifetimes of the reference backend: access 30 min, refresh 1 day. */
const ACCESS_MAX_AGE = 30 * 60;
const REFRESH_MAX_AGE = 24 * 60 * 60;

const baseCookie = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

export function setSessionCookies(
  response: NextResponse,
  tokens: { access: string; refresh?: string },
) {
  response.cookies.set(ACCESS_COOKIE, tokens.access, { ...baseCookie, maxAge: ACCESS_MAX_AGE });
  if (tokens.refresh) {
    response.cookies.set(REFRESH_COOKIE, tokens.refresh, { ...baseCookie, maxAge: REFRESH_MAX_AGE });
  }
}

export function clearSessionCookies(response: NextResponse) {
  response.cookies.set(ACCESS_COOKIE, "", { ...baseCookie, maxAge: 0 });
  response.cookies.set(REFRESH_COOKIE, "", { ...baseCookie, maxAge: 0 });
}

type RefreshResult =
  | { ok: true; access: string; refresh?: string }
  | { ok: false; reason: "expired" | "unreachable" | "unconfigured" };

/** `POST /api/v1/auth/refresh/` (SimpleJWT TokenRefreshView, rotation enabled). */
export async function refreshTokens(refresh: string): Promise<RefreshResult> {
  const origin = getApiOrigin();
  if (!origin) return { ok: false, reason: "unconfigured" };
  try {
    const res = await fetch(`${origin}${API_PREFIX}/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ refresh }),
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, reason: "expired" };
    const data = (await res.json()) as { access?: unknown; refresh?: unknown };
    if (typeof data.access !== "string") return { ok: false, reason: "expired" };
    return {
      ok: true,
      access: data.access,
      refresh: typeof data.refresh === "string" ? data.refresh : undefined,
    };
  } catch {
    return { ok: false, reason: "unreachable" };
  }
}
