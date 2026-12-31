import { api } from "./api";
import type { Wallet } from "@/types/api";

/** `GET /api/v1/clients/{id}/wallet/`. Read-only: balances change only through deposits and withdrawals. */
export const getClientWallet = (clientId: string) => api<Wallet>(`clients/${clientId}/wallet`);
