import "server-only";

import type { NextResponse } from "next/server";

import { API_PREFIX, getApiOrigin } from "./config";

export const ACCESS_COOKIE = "akiba_access";
export const REFRESH_COOKIE = "akiba_refresh";

/** Mirrors SIMPLE_JWT in backend/config/settings.py: access 15 min, refresh 1 h, renewed while AKIBA is in use. */
const ACCESS_MAX_AGE = 15 * 60;
const REFRESH_MAX_AGE = 60 * 60;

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

export const UPSTREAM_TIMEOUT_MS = 15_000;

type RefreshResult =
  | { ok: true; access: string; refresh?: string }
  | { ok: false; reason: "expired" | "inactive" | "unreachable" | "unconfigured" };

/*
 * Refresh tokens rotate and the previous one is blacklisted. If two tabs renew
 * with the same token at once, the second would be refused and log the user
 * out. Recent renewals are remembered for a few seconds (per server instance)
 * and shared with any request presenting the same, just-rotated token.
 */
const GRACE_MS = 20_000;
const recent = new Map<string, { at: number; result: RefreshResult & { ok: true } }>();
const inflight = new Map<string, Promise<RefreshResult>>();

function remember(token: string, result: RefreshResult & { ok: true }) {
  const now = Date.now();
  for (const [key, value] of recent) if (now - value.at > GRACE_MS) recent.delete(key);
  recent.set(token, { at: now, result });
}

/** `POST /api/v1/auth/refresh/` (SimpleJWT, rotation + blacklist). */
export function refreshTokens(refresh: string): Promise<RefreshResult> {
  const cached = recent.get(refresh);
  if (cached && Date.now() - cached.at < GRACE_MS) return Promise.resolve(cached.result);
  const running = inflight.get(refresh);
  if (running) return running;
  const task = doRefresh(refresh).finally(() => inflight.delete(refresh));
  inflight.set(refresh, task);
  return task;
}

async function doRefresh(refresh: string): Promise<RefreshResult> {
  const origin = getApiOrigin();
  if (!origin) return { ok: false, reason: "unconfigured" };
  try {
    const res = await fetch(`${origin}${API_PREFIX}/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ refresh }),
      cache: "no-store",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as { code?: unknown } | null;
      return { ok: false, reason: data?.code === "user_inactive" ? "inactive" : "expired" };
    }
    const data = (await res.json()) as { access?: unknown; refresh?: unknown };
    if (typeof data.access !== "string") return { ok: false, reason: "expired" };
    const result = {
      ok: true as const,
      access: data.access,
      refresh: typeof data.refresh === "string" ? data.refresh : undefined,
    };
    remember(refresh, result);
    return result;
  } catch {
    return { ok: false, reason: "unreachable" };
  }
}

/** `POST /api/v1/auth/logout/` — blacklists the refresh token. Best effort. */
export async function revokeRefreshToken(refresh: string): Promise<void> {
  const origin = getApiOrigin();
  if (!origin) return;
  try {
    await fetch(`${origin}${API_PREFIX}/auth/logout/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ refresh }),
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
  } catch {
    // The cookies are cleared anyway; the token expires on its own.
  }
}
