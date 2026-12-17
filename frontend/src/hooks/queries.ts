"use client";

import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";

import { createClient, getClient, listClients, updateClient } from "@/lib/clients";
import { getDashboard } from "@/lib/dashboard";
import { createTransaction, getTransaction, listTransactions, type TransactionFilters } from "@/lib/transactions";
import { getCurrentUser } from "@/lib/users";
import { getClientWallet } from "@/lib/wallets";
import type { Client, CreateClientPayload, CreateTransactionPayload, Transaction, UpdateClientPayload } from "@/types/api";

export const qk = {
  me: ["me"] as const,
  dashboard: ["dashboard"] as const,
  clients: (params: { page: number; search: string; pageSize?: number }) => ["clients", "list", params] as const,
  client: (id: string) => ["clients", "detail", id] as const,
  wallet: (clientId: string) => ["wallets", clientId] as const,
  transactions: (filters: TransactionFilters) => ["transactions", "list", filters] as const,
  transaction: (id: string) => ["transactions", "detail", id] as const,
  lastActivity: (clientId: string) => ["transactions", "last", clientId] as const,
  statement: (clientId: string) => ["transactions", "statement", clientId] as const,
};

export function useCurrentUser() {
  return useQuery({ queryKey: qk.me, queryFn: getCurrentUser, staleTime: 5 * 60_000 });
}

export function useDashboard() {
  return useQuery({ queryKey: qk.dashboard, queryFn: getDashboard, refetchInterval: 60_000 });
}

export function useClients(params: { page: number; search: string; pageSize?: number }, enabled = true) {
  return useQuery({
    queryKey: qk.clients(params),
    queryFn: () => listClients({ page: params.page, search: params.search, page_size: params.pageSize }),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useClient(id: string | undefined) {
  return useQuery({ queryKey: qk.client(id ?? ""), queryFn: () => getClient(id!), enabled: !!id });
}

export function useWallet(clientId: string | undefined) {
  return useQuery({ queryKey: qk.wallet(clientId ?? ""), queryFn: () => getClientWallet(clientId!), enabled: !!clientId, staleTime: 10_000 });
}

export function useTransactions(filters: TransactionFilters, enabled = true) {
  return useQuery({
    queryKey: qk.transactions(filters),
    queryFn: ({ signal }) => listTransactions(filters, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useTransaction(id: string | undefined) {
  return useQuery({ queryKey: qk.transaction(id ?? ""), queryFn: () => getTransaction(id!), enabled: !!id, staleTime: Infinity });
}

/** Latest transaction visible to the current user for a client (AGENT: their own operations only). */
export function useLastActivity(clientId: string | undefined) {
  return useQuery({
    queryKey: qk.lastActivity(clientId ?? ""),
    queryFn: async () => (await listTransactions({ client: clientId, page_size: 1 })).results[0] ?? null,
    enabled: !!clientId,
  });
}

/**
 * Resolves client records for a set of ids (transactions only carry the client UUID).
 * Each id is cached separately and shared with the client detail query.
 */
export function useClientsById(ids: string[]) {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  const results = useQueries({
    queries: unique.map((id) => ({ queryKey: qk.client(id), queryFn: () => getClient(id), staleTime: 5 * 60_000, retry: false })),
  });
  const map = new Map<string, { client?: Client; failed: boolean; loading: boolean }>();
  unique.forEach((id, i) => {
    const r = results[i];
    map.set(id, { client: r?.data, failed: !!r?.isError, loading: !!r?.isPending });
  });
  return map;
}

export function useCreateClient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateClientPayload) => createClient(payload),
    onSuccess: (client) => {
      qc.setQueryData(qk.client(client.id), client);
      void qc.invalidateQueries({ queryKey: ["clients", "list"] });
      void qc.invalidateQueries({ queryKey: qk.dashboard });
    },
  });
}

export function useUpdateClient(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateClientPayload) => updateClient(id, payload),
    onSuccess: (client) => {
      qc.setQueryData(qk.client(id), client);
      void qc.invalidateQueries({ queryKey: ["clients", "list"] });
      void qc.invalidateQueries({ queryKey: qk.dashboard });
    },
  });
}

export function useCreateTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateTransactionPayload) => createTransaction(payload),
    onSuccess: (tx: Transaction) => {
      qc.setQueryData(qk.transaction(tx.id), tx);
      void qc.invalidateQueries({ queryKey: qk.wallet(tx.client) });
      void qc.invalidateQueries({ queryKey: ["transactions"] });
      void qc.invalidateQueries({ queryKey: qk.dashboard });
    },
  });
}
