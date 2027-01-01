import "server-only";

import type { NextRequest } from "next/server";

/** Read by Django to limit sign-in attempts per internet connection (backend/users/throttling.py). */
export const CLIENT_ADDRESS_HEADER = "X-Akiba-Client-Address";

/**
 * Address of the browser. The last entry is the one written by the proxy closest to us:
 * the ones before it can be made up by the caller.
 */
export function clientAddress(request: NextRequest): string {
  return request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "";
}
