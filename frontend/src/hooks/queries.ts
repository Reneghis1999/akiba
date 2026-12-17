"use client";

import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";

import { createClient, getClient, getClientWallet, listClients, updateClient, type ClientFilters } from "@/lib/clients";
import { getDashboard } from "@/lib/dashboard";
import { getTransaction, listTransactions, performOperation, type TransactionFilters } from "@/lib/transactions";
import {
  createAgent,
  getAgent,
  getAgentActivity,
  getCurrentUser,
  listAgents,
  setAgentActive,
  type AgentFilters,
} from "@/lib/users";
import { listWallets, type WalletFilters } from "@/lib/wallets";
import type {
  Agent,
  Client,
  CreateAgentPayload,
  CreateClientPayload,
  OperationPayload,
  Transaction,
  TransactionType,
  UpdateClientPayload,
} from "@/types/api";

export const qk = {
  me: ["me"] as const,
  dashboard: ["dashboard"] as const,
  clients: (filters: ClientFilters) => ["clients", "list", filters] as const,
  client: (id: string) => ["clients", "detail", id] as const,
  wallet: (clientId: string) => ["wallets", "client", clientId] as const,
  wallets: (filters: WalletFilters) => ["wallets", "list", filters] as const,
  transactions: (filters: TransactionFilters) => ["transactions", "list", filters] as const,
  transaction: (id: string) => ["transactions", "detail", id] as const,
  lastActivity: (clientId: string) => ["transactions", "last", clientId] as const,
  statement: (clientId: string, from: string, to: string) => ["transactions", "statement", clientId, from, to] as const,
  agents: (filters: AgentFilters) => ["agents", "list", filters] as const,
  agent: (id: string) => ["agents", "detail", id] as const,
  agentActivity: (id: string) => ["agents", "activity", id] as const,
};

export function useCurrentUser() {
  return useQuery({ queryKey: qk.me, queryFn: getCurrentUser, staleTime: 5 * 60_000 });
}

export function useDashboard() {
  return useQuery({ queryKey: qk.dashboard, queryFn: getDashboard, refetchInterval: 60_000 });
}

export function useClients(filters: ClientFilters, enabled = true) {
  return useQuery({
    queryKey: qk.clients(filters),
    queryFn: () => listClients(filters),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useClient(id: string | undefined) {
  return useQuery({ queryKey: qk.client(id ?? ""), queryFn: () => getClient(id!), enabled: !!id });
}

export function useWallet(clientId: string | undefined) {
  return useQuery({
    queryKey: qk.wallet(clientId ?? ""),
    queryFn: () => getClientWallet(clientId!),
    enabled: !!clientId,
    staleTime: 10_000,
  });
}

export function useWallets(filters: WalletFilters) {
  return useQuery({ queryKey: qk.wallets(filters), queryFn: () => listWallets(filters), placeholderData: keepPreviousData });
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

/** Latest operation on a client's wallet. */
export function useLastActivity(clientId: string | undefined) {
  return useQuery({
    queryKey: qk.lastActivity(clientId ?? ""),
    queryFn: async () => (await listTransactions({ client: clientId, page_size: 1 })).results[0] ?? null,
    enabled: !!clientId,
  });
}

/** Resolves client records for ids kept locally (Express recents store ids only). */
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
      void qc.invalidateQueries({ queryKey: ["wallets"] });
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

export interface OperationInput {
  type: TransactionType;
  payload: OperationPayload;
  /** One key per confirmed operation: re-sending it can never debit twice. */
  idempotencyKey: string;
}

export function usePerformOperation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ type, payload, idempotencyKey }: OperationInput) => performOperation(type, payload, idempotencyKey),
    onSuccess: (tx: Transaction) => {
      qc.setQueryData(qk.transaction(tx.id), tx);
      void qc.invalidateQueries({ queryKey: qk.client(tx.client.id) });
      void qc.invalidateQueries({ queryKey: ["clients", "list"] });
      void qc.invalidateQueries({ queryKey: ["wallets"] });
      void qc.invalidateQueries({ queryKey: ["transactions"] });
      void qc.invalidateQueries({ queryKey: ["agents"] });
      void qc.invalidateQueries({ queryKey: qk.dashboard });
    },
  });
}

/* ---------------------------------------------------------------- agents */

export function useAgents(filters: AgentFilters) {
  return useQuery({ queryKey: qk.agents(filters), queryFn: () => listAgents(filters), placeholderData: keepPreviousData });
}

export function useAgent(id: string | undefined) {
  return useQuery({ queryKey: qk.agent(id ?? ""), queryFn: () => getAgent(id!), enabled: !!id });
}

export function useAgentActivity(id: string | undefined) {
  return useQuery({ queryKey: qk.agentActivity(id ?? ""), queryFn: () => getAgentActivity(id!), enabled: !!id });
}

export function useCreateAgent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateAgentPayload) => createAgent(payload),
    onSuccess: (agent: Agent) => {
      qc.setQueryData(qk.agent(agent.id), agent);
      void qc.invalidateQueries({ queryKey: ["agents", "list"] });
    },
  });
}

export function useSetAgentActive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => setAgentActive(id, active),
    onSuccess: (agent: Agent) => {
      qc.setQueryData(qk.agent(agent.id), agent);
      void qc.invalidateQueries({ queryKey: ["agents", "list"] });
    },
  });
}
