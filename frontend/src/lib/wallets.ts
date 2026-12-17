import { api } from "./api";
import type { Wallet } from "@/types/api";

/** `GET /api/v1/wallets/{client_id}/` — the wallet is addressed by its client's id. */
export const getClientWallet = (clientId: string) => api<Wallet>(`wallets/${clientId}`);
