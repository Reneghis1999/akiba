import { api } from "./api";
import type { OperationPayload, OperationPreview, Paginated, Transaction, TransactionType } from "@/types/api";

export const TRANSACTIONS_PAGE_SIZE = 10;

export interface TransactionFilters {
  page?: number;
  page_size?: number;
  type?: TransactionType;
  client?: string;
  /** Agent UUID — honoured for ADMIN only. */
  performed_by?: string;
  /** Reference, client name or phone. */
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
export const previewOperation = (type: TransactionType, payload: OperationPayload) =>
  api<OperationPreview>("transactions/preview", { method: "POST", body: { ...payload, transaction_type: type } });

/**
 * `POST /api/v1/transactions/deposit/` or `/withdraw/`.
 * Django locks the wallet, checks the balance and writes the record atomically.
 * The idempotency key makes a retried or double-clicked submission harmless.
 */
export const performOperation = (type: TransactionType, payload: OperationPayload, idempotencyKey: string) =>
  api<Transaction>(type === "DEPOSIT" ? "transactions/deposit" : "transactions/withdraw", {
    method: "POST",
    body: payload,
    idempotencyKey,
  });
