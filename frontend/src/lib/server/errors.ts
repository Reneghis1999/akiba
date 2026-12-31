import "server-only";

import { NextResponse } from "next/server";

import { DEFAULT_MESSAGES, type ApiErrorCode } from "@/lib/api-error";

/** Uniform error envelope produced by the BFF itself (not by Django). */
export function bffError(status: number, code: ApiErrorCode, detail: string = DEFAULT_MESSAGES[code]) {
  return NextResponse.json({ detail, code, source: "akiba-frontend" }, { status });
}
