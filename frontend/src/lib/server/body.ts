import "server-only";

import type { NextRequest } from "next/server";

/** The largest form of AKIBA weighs about a kilobyte. */
const MAX_BYTES = 32_768;

/** Text of the request, or null when it is too large. Stops reading there, whatever `Content-Length` says. */
export async function readBody(request: NextRequest): Promise<string | null> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    size += part.value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(part.value);
  }
  return Buffer.concat(chunks).toString("utf8");
}
