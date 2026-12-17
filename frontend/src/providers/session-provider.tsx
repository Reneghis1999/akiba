"use client";

import { createContext, useContext } from "react";

import type { CurrentUser } from "@/types/api";

const SessionContext = createContext<CurrentUser | null>(null);

export function SessionProvider({ user, children }: { user: CurrentUser; children: React.ReactNode }) {
  return <SessionContext.Provider value={user}>{children}</SessionContext.Provider>;
}

/** The authenticated user (from `GET /api/v1/auth/me/`). Only available inside the dashboard shell. */
export function useSession(): CurrentUser {
  const user = useContext(SessionContext);
  if (!user) throw new Error("useSession must be used inside the dashboard shell");
  return user;
}

export function useIsAdmin() {
  return useSession().role === "ADMIN";
}
