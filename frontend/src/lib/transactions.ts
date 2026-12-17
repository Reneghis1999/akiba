import { api } from "./api";
import type { CreateTransactionPayload, Paginated, Transaction, TransactionType } from "@/types/api";

export const TRANSACTIONS_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 100;

export interface TransactionFilters {
  page?: number;
  page_size?: number;
  type?: TransactionType;
  client?: string;
}

/**
 * `GET /api/v1/transactions/?page=&page_size=&type=&client=`
 * ADMIN sees every transaction, AGENT only those they performed (backend rule).
 */
export const listTransactions = (filters: TransactionFilters = {}, signal?: AbortSignal) =>
  api<Paginated<Transaction>>("transactions", {
    query: {
      page: filters.page ?? 1,
      page_size: filters.page_size ?? TRANSACTIONS_PAGE_SIZE,
      type: filters.type,
      client: filters.client,
    },
    signal,
  });

/** `GET /api/v1/transactions/{id}/` */
export const getTransaction = (id: string) => api<Transaction>(`transactions/${id}`);

/** `POST /api/v1/transactions/create/` — Django validates and updates the balance atomically. */
export const createTransaction = (payload: CreateTransactionPayload) =>
  api<Transaction>("transactions/create", { method: "POST", body: payload });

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
