"use client";

import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";

import { createClient, getClient, listClients, searchRecipients, updateClient, type ClientFilters } from "@/lib/clients";
import { getDashboard } from "@/lib/dashboard";
import { downloadReceipt, downloadStatement, getStatement, type Period } from "@/lib/documents";
import { getTransaction, listTransactions, performOperation, previewOperation, type TransactionFilters } from "@/lib/transactions";
import {
  createAgent,
  getAgent,
  getAgentActivity,
  getCurrentUser,
  listAgents,
  resetAgentPassword,
  setAgentActive,
  updateAgent,
  type AgentFilters,
} from "@/lib/users";
import { getClientWallet } from "@/lib/wallets";
import type {
  Agent,
  Client,
  CreateAgentPayload,
  CreateClientPayload,
  OperationPayload,
  OperationType,
  Transaction,
  UpdateAgentPayload,
  UpdateClientPayload,
} from "@/types/api";

export const qk = {
  me: ["me"] as const,
  dashboard: ["dashboard"] as const,
  clients: (filters: ClientFilters) => ["clients", "list", filters] as const,
  client: (id: string) => ["clients", "detail", id] as const,
  recipients: (clientId: string, search: string) => ["clients", "recipients", clientId, search] as const,
  wallet: (clientId: string) => ["wallets", "client", clientId] as const,
  transactions: (filters: TransactionFilters) => ["transactions", "list", filters] as const,
  transaction: (id: string) => ["transactions", "detail", id] as const,
  statement: (clientId: string, period: Period) => ["transactions", "statement", clientId, period] as const,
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

export function useRecipients(clientId: string, search: string) {
  return useQuery({ queryKey: qk.recipients(clientId, search), queryFn: () => searchRecipients(clientId, search), placeholderData: keepPreviousData, enabled: !!search });
}

export function useWallet(clientId: string | undefined) {
  return useQuery({
    queryKey: qk.wallet(clientId ?? ""),
    queryFn: () => getClientWallet(clientId!),
    enabled: !!clientId,
    staleTime: 10_000,
  });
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

export function useStatement(clientId: string, period: Period | null) {
  return useQuery({
    queryKey: qk.statement(clientId, period ?? { date_from: "", date_to: "" }),
    queryFn: () => getStatement(clientId, period!),
    enabled: !!period,
  });
}

/* Files are written by Django; these only expose the pending and error states. */
export function useDownloadReceipt() {
  return useMutation({ mutationFn: (transactionId: string) => downloadReceipt(transactionId) });
}

export function useDownloadStatement(clientId: string) {
  return useMutation({ mutationFn: ({ period, format }: { period: Period; format: "pdf" | "csv" }) => downloadStatement(clientId, period, format) });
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

/** Asks Django what the operation would do. A mutation because the figures must be fresh every time. */
export function usePreviewOperation() {
  return useMutation({
    mutationFn: ({ type, payload }: { type: OperationType; payload: OperationPayload }) => previewOperation(type, payload),
  });
}

export interface OperationInput {
  type: OperationType;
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
      // Every client, not only this one: a transfer changes two balances.
      void qc.invalidateQueries({ queryKey: ["clients"] });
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

export function useUpdateAgent(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateAgentPayload) => updateAgent(id, payload),
    onSuccess: (agent: Agent) => {
      qc.setQueryData(qk.agent(agent.id), agent);
      void qc.invalidateQueries({ queryKey: ["agents", "list"] });
      void qc.invalidateQueries({ queryKey: qk.me });
    },
  });
}

export function useResetAgentPassword(id: string) {
  return useMutation({ mutationFn: (password: string) => resetAgentPassword(id, password) });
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
