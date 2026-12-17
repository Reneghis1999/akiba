"use client";

import { useState } from "react";
import { Plus, ReceiptText, UserRound, X } from "lucide-react";

import { ClientPicker } from "@/components/clients/client-picker";
import { TransactionTable } from "@/components/transactions/transaction-table";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/overlay";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Segmented } from "@/components/ui/segmented";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useClient, useTransactions } from "@/hooks/queries";
import { useUrlState } from "@/hooks/use-url-state";
import { cn } from "@/lib/cn";
import { fullName } from "@/lib/format";
import { TRANSACTIONS_PAGE_SIZE } from "@/lib/transactions";
import { useSession } from "@/providers/session-provider";
import type { TransactionType } from "@/types/api";

export function TransactionsView() {
  const user = useSession();
  const { params, set } = useUrlState();
  const [picker, setPicker] = useState(false);

  const page = Math.max(1, Number(params.get("page")) || 1);
  const typeParam = params.get("type");
  const type: TransactionType | undefined = typeParam === "DEPOSIT" || typeParam === "WITHDRAWAL" ? typeParam : undefined;
  const clientId = params.get("client") ?? undefined;

  const list = useTransactions({ page, type, client: clientId });
  const client = useClient(clientId);

  return (
    <div>
      <PageHeader
        index="04 — Journal"
        title="Transactions"
        description={
          user.role === "ADMIN"
            ? "Journal de toutes les opérations. Une opération validée ne se modifie pas et ne se supprime pas."
            : "Les opérations que vous avez effectuées. Une opération validée ne se modifie pas et ne se supprime pas."
        }
        actions={
          <ButtonLink href="/dashboard/transactions/new">
            <Plus className="size-4" aria-hidden /> Nouvelle opération
          </ButtonLink>
        }
      />

      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center">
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
        {clientId ? (
          <span className="inline-flex h-9 items-center gap-2 rounded-[var(--radius-sm)] border border-prune/30 bg-warm-white pl-3 pr-1 text-[13px]">
            <UserRound className="size-3.5 text-prune" aria-hidden />
            {client.data ? fullName(client.data) : client.isError ? "Client inaccessible" : "Client…"}
            <button onClick={() => set({ client: null, page: null })} className="rounded p-1 text-ink-muted hover:bg-sand-light hover:text-ink" aria-label="Retirer le filtre client">
              <X className="size-3.5" />
            </button>
          </span>
        ) : (
          <Button variant="outline" size="md" className="h-9" onClick={() => setPicker(true)}>
            <UserRound className="size-4" aria-hidden /> Filtrer par client
          </Button>
        )}
        {list.data && <span className="text-[13px] text-ink-muted tabular md:ml-auto">{list.data.count} opération{list.data.count > 1 ? "s" : ""}</span>}
      </div>

      {list.isPending ? (
        <SkeletonRows rows={8} />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : list.data.results.length === 0 ? (
        <EmptyState
          icon={<ReceiptText className="size-6" />}
          title={type || clientId ? "Aucune opération pour ces filtres" : "Aucune opération"}
          description={type || clientId ? "Modifiez ou retirez les filtres." : "Les opérations validées par le serveur apparaîtront ici."}
          action={!type && !clientId ? <ButtonLink href="/dashboard/transactions/new" size="sm">Saisir une opération</ButtonLink> : undefined}
        />
      ) : (
        <div className={cn("transition-opacity", list.isPlaceholderData && "opacity-60")}>
          <TransactionTable transactions={list.data.results} />
          <Pagination className="mt-5" page={page} pageSize={TRANSACTIONS_PAGE_SIZE} count={list.data.count} onPageChange={(p) => set({ page: p === 1 ? null : p })} disabled={list.isFetching} />
        </div>
      )}

      <p className="mt-10 border-t border-line pt-4 text-[12px] leading-relaxed text-ink-muted">
        Filtres disponibles côté serveur : type et client. Le filtrage par période et par agent nécessite des paramètres que l&apos;API n&apos;expose pas encore
        (<code className="font-mono">created_after</code>, <code className="font-mono">created_before</code>, <code className="font-mono">performed_by</code>). Pour un client,
        le relevé par période charge l&apos;historique complet.
      </p>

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
