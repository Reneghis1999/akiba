import { api } from "./api";
import type { OperationPayload, OperationPreview, OperationType, Paginated, Transaction } from "@/types/api";

export const TRANSACTIONS_PAGE_SIZE = 10;

/** TRANSFER covers both sides. */
export type TransactionTypeFilter = "DEPOSIT" | "WITHDRAWAL" | "TRANSFER";

export interface TransactionFilters {
  page?: number;
  page_size?: number;
  type?: TransactionTypeFilter;
  client?: string;
  /** Agent UUID — honoured for ADMIN only. */
  performed_by?: string;
  /** Reference, name or phone of the client, name of the other client of a transfer. */
  search?: string;
  /** Inclusive local dates (YYYY-MM-DD, Africa/Lome). */
  created_after?: string;
  created_before?: string;
}

/** `GET /api/v1/transactions/` — ADMIN: all; AGENT: the full history of their clients. */
export const listTransactions = (filters: TransactionFilters = {}, signal?: AbortSignal) =>
  api<Paginated<Transaction>>("transactions", {
    query: {
      page: filters.page ?? 1,
      page_size: filters.page_size ?? TRANSACTIONS_PAGE_SIZE,
      type: filters.type,
      client: filters.client,
      performed_by: filters.performed_by,
      search: filters.search?.trim(),
      created_after: filters.created_after,
      created_before: filters.created_before,
    },
    signal,
  });

/** `GET /api/v1/transactions/{id}/` */
export const getTransaction = (id: string) => api<Transaction>(`transactions/${id}`);

/** `POST /api/v1/transactions/preview/`: same checks as the operation, returns both balances, writes nothing. */
export const previewOperation = (type: OperationType, payload: OperationPayload) =>
  api<OperationPreview>("transactions/preview", { method: "POST", body: { ...payload, transaction_type: type } });

const ENDPOINT: Record<OperationType, string> = {
  DEPOSIT: "transactions/deposit",
  WITHDRAWAL: "transactions/withdraw",
  TRANSFER_OUT: "transactions/transfer",
};

/**
 * `POST /api/v1/transactions/deposit/`, `/withdraw/` or `/transfer/`.
 * Django locks the wallet (both of them for a transfer), checks the balance and writes the record atomically.
 * The idempotency key makes a retried or double-clicked submission harmless.
 */
export const performOperation = (type: OperationType, payload: OperationPayload, idempotencyKey: string) =>
  api<Transaction>(ENDPOINT[type], {
    method: "POST",
    body: payload,
    idempotencyKey,
  });
