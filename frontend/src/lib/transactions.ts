import { api } from "./api";
import type { OperationPayload, Paginated, Transaction, TransactionType } from "@/types/api";

export const TRANSACTIONS_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 100;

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

/**
 * Walks every page of a filtered list (page_size 100) so that statements are
 * computed on the complete data set, never on a single page.
 */
export async function listAllTransactions(
  filters: Omit<TransactionFilters, "page" | "page_size">,
  opts: { signal?: AbortSignal; onProgress?: (loaded: number, total: number) => void; maxPages?: number } = {},
): Promise<{ results: Transaction[]; count: number }> {
  const maxPages = opts.maxPages ?? 200;
  const results: Transaction[] = [];
  let page = 1;
  let count = 0;
  for (;;) {
    const data = await listTransactions({ ...filters, page, page_size: MAX_PAGE_SIZE }, opts.signal);
    count = data.count;
    results.push(...data.results);
    opts.onProgress?.(results.length, count);
    if (!data.next || page >= maxPages) break;
    page += 1;
  }
  if (results.length < count) {
    throw new Error(`Relevé incomplet : ${results.length} opérations chargées sur ${count}.`);
  }
  return { results, count };
}
