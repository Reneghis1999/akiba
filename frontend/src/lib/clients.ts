import { api } from "./api";
import type { Client, CreateClientPayload, Paginated, UpdateClientPayload } from "@/types/api";

export const CLIENTS_PAGE_SIZE = 10;

/** `GET /api/v1/clients/?page=&page_size=&search=` (search: names, phone, email, ID number) */
export const listClients = (params: { page?: number; search?: string; page_size?: number }) =>
  api<Paginated<Client>>("clients", {
    query: { page: params.page ?? 1, page_size: params.page_size ?? CLIENTS_PAGE_SIZE, search: params.search?.trim() },
  });

/** `GET /api/v1/clients/{id}/` */
export const getClient = (id: string) => api<Client>(`clients/${id}`);

/** `POST /api/v1/clients/` — Django creates the wallet (balance 0) in the same transaction. */
export const createClient = (payload: CreateClientPayload) =>
  api<Client>("clients", { method: "POST", body: payload });

/** `PATCH /api/v1/clients/{id}/` — immutable identity fields are refused by Django. */
export const updateClient = (id: string, payload: UpdateClientPayload) =>
  api<Client>(`clients/${id}`, { method: "PATCH", body: payload });
