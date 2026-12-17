"use client";

import { useEffect, useState } from "react";
import { Plus, ReceiptText, UserRound, X } from "lucide-react";

import { ClientPicker } from "@/components/clients/client-picker";
import { TransactionTable } from "@/components/transactions/transaction-table";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Dialog } from "@/components/ui/overlay";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { Segmented } from "@/components/ui/segmented";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useClient, useTransactions } from "@/hooks/queries";
import { useDebounced } from "@/hooks/use-debounced";
import { useUrlState } from "@/hooks/use-url-state";
import { cn } from "@/lib/cn";
import { dayKey, fullName } from "@/lib/format";
import { TRANSACTIONS_PAGE_SIZE } from "@/lib/transactions";
import { useSession } from "@/providers/session-provider";
import { AgentFilter } from "@/components/agents/agent-filter";
import type { TransactionType } from "@/types/api";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function TransactionsView() {
  const user = useSession();
  const { params, set } = useUrlState();
  const [picker, setPicker] = useState(false);

  const page = Math.max(1, Number(params.get("page")) || 1);
  const typeParam = params.get("type");
  const type: TransactionType | undefined = typeParam === "DEPOSIT" || typeParam === "WITHDRAWAL" ? typeParam : undefined;
  const clientId = params.get("client") ?? undefined;
  const agentId = user.role === "ADMIN" ? (params.get("agent") ?? undefined) : undefined;
  const from = DATE_RE.test(params.get("from") ?? "") ? params.get("from")! : undefined;
  const to = DATE_RE.test(params.get("to") ?? "") ? params.get("to")! : undefined;

  const [search, setSearch] = useState(params.get("q") ?? "");
  const debounced = useDebounced(search.trim(), 300);
  useEffect(() => {
    if ((params.get("q") ?? "") !== debounced) set({ q: debounced, page: null });
  }, [debounced, params, set]);

  const list = useTransactions({
    page,
    type,
    client: clientId,
    performed_by: agentId,
    search: params.get("q") ?? undefined,
    created_after: from,
    created_before: to,
  });
  const client = useClient(clientId);
  const filtered = !!(type || clientId || agentId || from || to || params.get("q"));
  const today = dayKey(new Date());

  return (
    <div>
      <PageHeader
        index="04 — Journal"
        title="Transactions"
        description={
          user.role === "ADMIN"
            ? "Journal de toutes les opérations de la plateforme. Une opération validée ne se modifie pas et ne se supprime pas."
            : "L'historique complet des clients de votre portefeuille. Une opération validée ne se modifie pas et ne se supprime pas."
        }
        actions={
          <ButtonLink href="/dashboard/transactions/new">
            <Plus className="size-4" aria-hidden /> Nouvelle opération
          </ButtonLink>
        }
      />

      <div className="mb-3 flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchInput label="Rechercher une opération" value={search} onChange={setSearch} placeholder="Référence, nom ou téléphone du client" className="lg:max-w-sm lg:flex-1" />
        <Segmented
          label="Type d'opération"
          value={type ?? "ALL"}
          onChange={(v) => set({ type: v === "ALL" ? null : v, page: null })}
          options={[
            { value: "ALL", label: "Toutes" },
            { value: "DEPOSIT", label: "Dépôts" },
            { value: "WITHDRAWAL", label: "Retraits" },
          ]}
        />
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3 border-y border-line py-3">
        <div className="flex items-center gap-2">
          <label htmlFor="tx-from" className="text-[13px] text-ink-muted">Du</label>
          <Input id="tx-from" type="date" value={from ?? ""} max={to ?? today} onChange={(e) => set({ from: e.target.value || null, page: null })} className="h-9 w-40" />
          <label htmlFor="tx-to" className="text-[13px] text-ink-muted">au</label>
          <Input id="tx-to" type="date" value={to ?? ""} min={from} max={today} onChange={(e) => set({ to: e.target.value || null, page: null })} className="h-9 w-40" />
        </div>
        {user.role === "ADMIN" && <AgentFilter id="tx-agent" value={agentId ?? ""} onChange={(v) => set({ agent: v, page: null })} />}
        {clientId ? (
          <span className="inline-flex h-9 items-center gap-2 rounded-[var(--radius-sm)] border border-night/25 bg-paper pl-3 pr-1 text-[13px]">
            <UserRound className="size-3.5 text-graphite" aria-hidden />
            {client.data ? fullName(client.data) : client.isError ? "Client inaccessible" : "Client…"}
            <button onClick={() => set({ client: null, page: null })} className="rounded p-1 text-ink-muted hover:bg-canvas hover:text-ink" aria-label="Retirer le filtre client">
              <X className="size-3.5" />
            </button>
          </span>
        ) : (
          <Button variant="outline" size="md" className="h-9" onClick={() => setPicker(true)}>
            <UserRound className="size-4" aria-hidden /> Client
          </Button>
        )}
        {filtered && (
          <button
            onClick={() => {
              setSearch("");
              set({ q: null, type: null, client: null, agent: null, from: null, to: null, page: null });
            }}
            className="text-[13px] font-medium text-graphite hover:underline"
          >
            Réinitialiser
          </button>
        )}
        {list.data && <span className="text-[13px] text-ink-muted tabular lg:ml-auto">{list.data.count} opération{list.data.count > 1 ? "s" : ""}</span>}
      </div>

      {list.isPending ? (
        <SkeletonRows rows={8} />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : list.data.results.length === 0 ? (
        <EmptyState
          icon={<ReceiptText className="size-6" />}
          title={filtered ? "Aucune opération pour ces filtres" : "Aucune opération"}
          description={filtered ? "Modifiez ou retirez les filtres." : "Les opérations validées par le serveur apparaîtront ici."}
          action={!filtered ? <ButtonLink href="/dashboard/transactions/new" size="sm">Saisir une opération</ButtonLink> : undefined}
        />
      ) : (
        <div className={cn("transition-opacity", list.isPlaceholderData && "opacity-60")}>
          <TransactionTable transactions={list.data.results} />
          <Pagination className="mt-5" page={page} pageSize={TRANSACTIONS_PAGE_SIZE} count={list.data.count} onPageChange={(p) => set({ page: p === 1 ? null : p })} disabled={list.isFetching} />
        </div>
      )}

      <Dialog open={picker} onClose={() => setPicker(false)} title="Filtrer par client" description="Recherche sur le serveur.">
        <ClientPicker
          autoFocus
          onSelect={(c) => {
            set({ client: c.id, page: null });
            setPicker(false);
          }}
        />
      </Dialog>
    </div>
  );
}
