import { readResponse } from "./api";
import { ApiError, DEFAULT_MESSAGES } from "./api-error";
import type { LoginResponse } from "@/types/api";

/** Logs in through the BFF; tokens stay in httpOnly cookies. */
export async function login(email: string, password: string): Promise<{ user: LoginResponse["user"] | null }> {
  let response: Response;
  try {
    response = await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      credentials: "same-origin",
    });
  } catch {
    throw new ApiError({ status: 0, code: "network", message: DEFAULT_MESSAGES.network });
  }
  return readResponse(response);
}

/** False when the server was not reached: the cookies are httpOnly, so the session is still open. */
export async function logout(): Promise<boolean> {
  try {
    return (await fetch("/api/session", { method: "DELETE", credentials: "same-origin" })).ok;
  } catch {
    return false;
  }
}
