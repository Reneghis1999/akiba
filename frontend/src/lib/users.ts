import { api } from "./api";
import type { Agent, AgentActivity, CreateAgentPayload, CurrentUser, Paginated, UpdateAgentPayload, UserRole } from "@/types/api";

/** `GET /api/v1/auth/me/` (read-only) */
export const getCurrentUser = () => api<CurrentUser>("auth/me");

/** `POST /api/v1/auth/password/`. Ends every other session; the BFF keeps the tokens of this one. */
export const changeOwnPassword = (payload: { password: string; current_password?: string }) =>
  api<{ ok: true }>("auth/password", { method: "POST", body: payload });

export interface AgentFilters {
  page?: number;
  page_size?: number;
  search?: string;
  role?: UserRole;
  is_active?: boolean;
}

/** `GET /api/v1/users/` (ADMIN) */
export const listAgents = (filters: AgentFilters = {}) =>
  api<Paginated<Agent>>("users", {
    query: { page: filters.page ?? 1, page_size: filters.page_size, search: filters.search?.trim(), role: filters.role, is_active: filters.is_active },
  });

/** `GET /api/v1/users/{id}/` (ADMIN) */
export const getAgent = (id: string) => api<Agent>(`users/${id}`);

/** `GET /api/v1/users/{id}/activity/` (ADMIN) */
export const getAgentActivity = (id: string) => api<AgentActivity>(`users/${id}/activity`);

/** `POST /api/v1/users/` (ADMIN) */
export const createAgent = (payload: CreateAgentPayload) => api<Agent>("users", { method: "POST", body: payload });

/** `PATCH /api/v1/users/{id}/` (ADMIN) */
export const updateAgent = (id: string, payload: UpdateAgentPayload) => api<Agent>(`users/${id}`, { method: "PATCH", body: payload });

/** `POST /api/v1/users/{id}/password/` (ADMIN, never for oneself). The person has to sign in again. */
export const resetAgentPassword = (id: string, password: string) => api<Agent>(`users/${id}/password`, { method: "POST", body: { password } });

/** `POST /api/v1/users/{id}/activate/` · `/deactivate/` (ADMIN). Deactivation revokes the agent's sessions. */
export const setAgentActive = (id: string, active: boolean) =>
  api<Agent>(`users/${id}/${active ? "activate" : "deactivate"}`, { method: "POST" });
