import { api } from "./api";
import type { Agent, CreateAgentPayload, CurrentUser, Paginated } from "@/types/api";

/** `GET /api/v1/auth/me/` */
export const getCurrentUser = () => api<CurrentUser>("auth/me");

/* ------------------------------------------------------------------
 * Agent administration — the endpoints below are NOT implemented by
 * the backend yet. Proposed contract (docs/API_CONTRACT.md):
 *   GET   /api/v1/users/?search=&page=     → Paginated<Agent>   (ADMIN)
 *   POST  /api/v1/users/                   → Agent              (ADMIN)
 *   GET   /api/v1/users/{id}/              → Agent              (ADMIN)
 *   PATCH /api/v1/users/{id}/ {is_active}  → Agent              (ADMIN)
 * Until they exist the BFF answers `endpoint_unavailable` and the UI says so.
 * ------------------------------------------------------------------ */

export const listAgents = (params: { page?: number; search?: string }) =>
  api<Paginated<Agent>>("users", { query: params });

export const getAgent = (id: string) => api<Agent>(`users/${id}`);

export const createAgent = (payload: CreateAgentPayload) =>
  api<Agent>("users", { method: "POST", body: payload });

export const setAgentActive = (id: string, is_active: boolean) =>
  api<Agent>(`users/${id}`, { method: "PATCH", body: { is_active } });
