import { ApiError, DEFAULT_MESSAGES, codeForStatus, parseErrorPayload } from "./api-error";

export type Query = Record<string, string | number | boolean | undefined | null>;

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH";
  query?: Query;
  body?: unknown;
  signal?: AbortSignal;
  /** Sent as `Idempotency-Key`: replaying the same key never creates a second operation. */
  idempotencyKey?: string;
  timeoutMs?: number;
  accept?: string;
}

const DEFAULT_TIMEOUT_MS = 20_000;

function buildQuery(query?: Query): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

/* ------------------------------------------------------------------
 * Session renewal. Access tokens live 15 minutes and refresh tokens rotate
 * (the old one is blacklisted). Several queries failing at once must not each
 * spend the refresh token, so they share a single renewal request.
 * ------------------------------------------------------------------ */
let renewal: Promise<boolean> | null = null;

export function renewSession(): Promise<boolean> {
  renewal ??= fetch("/api/session/refresh", { method: "POST", credentials: "same-origin", cache: "no-store" })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => {
      setTimeout(() => (renewal = null), 0);
    });
  return renewal;
}

async function send(url: string, options: RequestOptions): Promise<Response> {
  const timeout = AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  const headers: Record<string, string> = { Accept: options.accept ?? "application/json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.idempotencyKey) headers["Idempotency-Key"] = options.idempotencyKey;
  try {
    return await fetch(url, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal,
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    if (timeout.aborted) throw new ApiError({ status: 0, code: "timeout", message: DEFAULT_MESSAGES.timeout });
    throw new ApiError({ status: 0, code: "network", message: DEFAULT_MESSAGES.network });
  }
}

/**
 * Calls the Django API through the Next.js BFF (`/api/backend/...`).
 * `path` is relative to `/api/v1/`, without slashes: e.g. "clients", "clients/<id>/wallet".
 */
export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return readResponse<T>(await call(path, options));
}

/** Fetches a file produced by Django (PDF, CSV) with the same session handling as `api`. */
export async function apiFile(path: string, query?: Query): Promise<{ blob: Blob; filename: string }> {
  const response = await call(path, { query, accept: "*/*", timeoutMs: 40_000 });
  if (!response.ok) await readResponse(response); // throws the matching ApiError
  const filename = /filename="([^"]+)"/.exec(response.headers.get("content-disposition") ?? "")?.[1] ?? "document";
  return { blob: await response.blob(), filename };
}

async function call(path: string, options: RequestOptions): Promise<Response> {
  const url = `/api/backend/${path.replace(/^\/+|\/+$/g, "")}${buildQuery(options.query)}`;
  let response = await send(url, options);
  if (response.status === 401 && (await peekCode(response)) === "access_expired") {
    if (!(await renewSession())) {
      throw new ApiError({ status: 401, code: "session_expired", message: DEFAULT_MESSAGES.session_expired });
    }
    response = await send(url, options);
  }
  return response;
}

async function peekCode(response: Response): Promise<string | null> {
  try {
    const data = (await response.clone().json()) as { code?: unknown };
    return typeof data.code === "string" ? data.code : null;
  } catch {
    return null;
  }
}

export async function readResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!response.ok) {
    const parsed = parseErrorPayload(payload);
    const code = parsed.code === "access_expired" ? "session_expired" : (parsed.code ?? codeForStatus(response.status));
    throw new ApiError({
      status: response.status,
      code,
      message: parsed.message ?? DEFAULT_MESSAGES[code],
      fieldErrors: parsed.fieldErrors,
      reason: parsed.reason,
    });
  }

  return payload as T;
}
