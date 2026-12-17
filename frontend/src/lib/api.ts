import { ApiError, DEFAULT_MESSAGES, codeForStatus, parseErrorPayload } from "./api-error";

type Query = Record<string, string | number | undefined | null>;

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH";
  query?: Query;
  body?: unknown;
  signal?: AbortSignal;
}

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

/**
 * Calls the Django API through the Next.js BFF (`/api/backend/...`).
 * `path` is relative to `/api/v1/`, without slashes: e.g. "clients", "wallets/<id>".
 */
export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const url = `/api/backend/${path.replace(/^\/+|\/+$/g, "")}${buildQuery(options.query)}`;
  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? "GET",
      headers: options.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError({ status: 0, code: "network", message: DEFAULT_MESSAGES.network });
  }
  return readResponse<T>(response);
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
    const code = parsed.code ?? codeForStatus(response.status);
    throw new ApiError({
      status: response.status,
      code,
      message: parsed.message ?? DEFAULT_MESSAGES[code],
      fieldErrors: parsed.fieldErrors,
    });
  }

  return payload as T;
}
