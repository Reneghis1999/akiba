import "server-only";

import { NextResponse } from "next/server";

import type { ApiErrorCode } from "@/lib/api-error";

/** Uniform error envelope produced by the BFF itself (not by Django). */
export function bffError(status: number, code: ApiErrorCode, detail: string) {
  return NextResponse.json({ detail, code, source: "akiba-frontend" }, { status });
}
