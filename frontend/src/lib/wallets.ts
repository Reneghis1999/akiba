import { api } from "./api";
import type { Paginated, Wallet } from "@/types/api";

export { getClientWallet } from "./clients";

export interface WalletFilters {
  page?: number;
  page_size?: number;
  search?: string;
  ordering?: "balance" | "-balance" | "updated_at" | "-updated_at" | "created_at" | "-created_at";
}

/** `GET /api/v1/wallets/` — read-only; balances change only through deposits and withdrawals. */
export const listWallets = (filters: WalletFilters = {}) =>
  api<Paginated<Wallet>>("wallets", {
    query: { page: filters.page ?? 1, page_size: filters.page_size ?? 10, search: filters.search?.trim(), ordering: filters.ordering },
  });
