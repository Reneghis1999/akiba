import { api } from "./api";
import type { Client, CreateClientPayload, Paginated, Recipient, UpdateClientPayload } from "@/types/api";

export const CLIENTS_PAGE_SIZE = 10;

export interface ClientFilters {
  page?: number;
  page_size?: number;
  /** Names, phone, email or ID number; several words narrow the search. */
  search?: string;
  is_active?: boolean;
  gender?: "MALE" | "FEMALE";
  /** Agent UUID — honoured for ADMIN only. */
  created_by?: string;
  ordering?: "created_at" | "-created_at" | "last_name" | "-last_name" | "balance" | "-balance";
}

/** `GET /api/v1/clients/` — ADMIN: every client; AGENT: the clients they registered. */
export const listClients = (filters: ClientFilters = {}) =>
  api<Paginated<Client>>("clients", {
    query: {
      page: filters.page ?? 1,
      page_size: filters.page_size ?? CLIENTS_PAGE_SIZE,
      search: filters.search?.trim(),
      is_active: filters.is_active,
      gender: filters.gender,
      created_by: filters.created_by,
      ordering: filters.ordering,
    },
  });

/** `GET /api/v1/clients/{id}/` (embeds the wallet summary and the creating agent) */
export const getClient = (id: string) => api<Client>(`clients/${id}`);

/** `POST /api/v1/clients/` — Django opens the wallet (balance 0) in the same database transaction. */
export const createClient = (payload: CreateClientPayload) =>
  api<Client>("clients", { method: "POST", body: payload });

/** `PATCH /api/v1/clients/{id}/` — identity fields are refused by Django after creation. */
export const updateClient = (id: string, payload: UpdateClientPayload) =>
  api<Client>(`clients/${id}`, { method: "PATCH", body: payload });

/** `GET /api/v1/clients/{id}/recipients/`: who this client can send money to. Never a balance. */
export const searchRecipients = (clientId: string, search: string) =>
  api<Recipient[]>(`clients/${clientId}/recipients`, { query: { search } });
