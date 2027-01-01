"use client";

import { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowRightLeft, ArrowUpRight, UserRound, X } from "lucide-react";

import { AgentFilter } from "@/components/agents/agent-filter";
import { ClientPicker } from "@/components/clients/client-picker";
import { TransactionTable } from "@/components/transactions/transaction-table";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { Dialog } from "@/components/ui/overlay";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { Segmented } from "@/components/ui/segmented";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, InlineNotice } from "@/components/ui/states";
import { useClient, useTransactions } from "@/hooks/queries";
import { useDebounced } from "@/hooks/use-debounced";
import { useUrlState } from "@/hooks/use-url-state";
import { dayKey } from "@/lib/format";
import { matchPreset, PERIOD_LABEL, presetPeriod, type PeriodPreset } from "@/lib/periods";
import { useSession } from "@/providers/session-provider";
import type { TransactionTypeFilter } from "@/lib/transactions";

const PAGE_SIZE = 15;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function TransactionsView() {
  const user = useSession();
  const isAdmin = user.role === "ADMIN";
  const { params, set } = useUrlState();
  const today = dayKey(new Date());

  const page = Math.max(1, Number(params.get("page")) || 1);
  const rawType = params.get("type");
  const type = rawType === "DEPOSIT" || rawType === "WITHDRAWAL" || rawType === "TRANSFER" ? rawType : "ALL";
  const agent = params.get("agent") ?? "";
  const clientId = params.get("client") ?? undefined;
  const from = DATE.test(params.get("from") ?? "") ? params.get("from")! : "";
  const to = DATE.test(params.get("to") ?? "") ? params.get("to")! : "";
  const urlSearch = params.get("q") ?? "";

  const [search, setSearch] = useState(urlSearch);
  const [picking, setPicking] = useState(false);
  const [custom, setCustom] = useState(false);
  const debounced = useDebounced(search.trim(), 250);
  useEffect(() => {
    if (debounced !== urlSearch) set({ q: debounced || null, page: null });
    // Only the typed text drives the URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const reversed = !!from && !!to && from > to;
  const client = useClient(clientId);
  const transactions = useTransactions(
    {
      page,
      page_size: PAGE_SIZE,
      type: type === "ALL" ? undefined : type,
      client: clientId,
      performed_by: isAdmin && agent ? agent : undefined,
      search: urlSearch,
      created_after: from || undefined,
      created_before: to || undefined,
    },
    !reversed,
  );

  const hasPeriod = !!from || !!to;
  const preset = hasPeriod && !custom ? matchPreset({ date_from: from, date_to: to }, today) : null;
  const period = custom || (hasPeriod && !preset) ? "custom" : (preset ?? "all");
  const filtered = type !== "ALL" || !!agent || !!clientId || hasPeriod || !!urlSearch;
  const clear = () => {
    setSearch("");
    setCustom(false);
    set({ q: null, type: null, agent: null, client: null, from: null, to: null, page: null });
  };

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Transactions" }]}
        title="Transactions"
        actions={
          <>
            <ButtonLink href="/dashboard/transactions/new?type=TRANSFER" variant="transfer" className="max-sm:order-last max-sm:basis-full">
              <ArrowRightLeft className="size-4" aria-hidden /> Transfert
            </ButtonLink>
            <ButtonLink href="/dashboard/transactions/new?type=WITHDRAWAL" variant="withdrawal">
              <ArrowUpRight className="size-4" aria-hidden /> Retrait
            </ButtonLink>
            <ButtonLink href="/dashboard/transactions/new?type=DEPOSIT">
              <ArrowDownLeft className="size-4" aria-hidden /> Dépôt
            </ButtonLink>
          </>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <SearchInput className="min-w-60 flex-1 max-md:basis-full" label="Rechercher une transaction" placeholder="Référence, nom ou téléphone" value={search} onChange={setSearch} busy={!!search && transactions.isPlaceholderData} />
        <Segmented
          label="Type d'opération"
          value={type}
          onChange={(v: "ALL" | TransactionTypeFilter) => set({ type: v === "ALL" ? null : v, page: null })}
          options={[
            { value: "ALL", label: "Tout" },
            { value: "DEPOSIT", label: "Dépôts" },
            { value: "WITHDRAWAL", label: "Retraits" },
            { value: "TRANSFER", label: "Transferts" },
          ]}
        />
        <Select
          aria-label="Période"
          className="w-44 max-md:min-w-40 max-md:flex-1"
          value={period}
          onChange={(e) => {
            const value = e.target.value;
            setCustom(value === "custom");
            if (value === "all") set({ from: null, to: null, page: null });
            else if (value !== "custom") {
              const p = presetPeriod(value as PeriodPreset, today);
              set({ from: p.date_from, to: p.date_to, page: null });
            }
          }}
        >
          <option value="all">Toutes les dates</option>
          {(Object.keys(PERIOD_LABEL) as PeriodPreset[]).map((p) => (
            <option key={p} value={p}>
              {PERIOD_LABEL[p]}
            </option>
          ))}
          <option value="custom">Dates au choix</option>
        </Select>
        {clientId ? (
          <span className="inline-flex h-10 items-center gap-2 rounded-control bg-royal-wash pr-1 pl-3 font-medium text-royal-deep max-lg:h-11">
            {client.data?.full_name ?? "Client choisi"}
            <button type="button" onClick={() => set({ client: null, page: null })} aria-label="Retirer le filtre client" className="grid size-8 place-items-center rounded-control hover:bg-royal/10">
              <X className="size-4" aria-hidden />
            </button>
          </span>
        ) : (
          <Button variant="outline" className="font-normal" onClick={() => setPicking(true)}>
            <UserRound className="size-4 text-ink-soft" aria-hidden /> Choisir un client
          </Button>
        )}
        {isAdmin && <AgentFilter value={agent} onChange={(v) => set({ agent: v, page: null })} className="w-48 max-md:min-w-40 max-md:flex-1" />}
        {filtered && (
          <Button variant="ghost" onClick={clear} className="text-royal">
            Tout effacer
          </Button>
        )}
      </div>

      {period === "custom" && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2">
            Du <Input type="date" className="w-40" value={from} max={to || today} onChange={(e) => set({ from: e.target.value || null, page: null })} />
          </label>
          <label className="flex items-center gap-2">
            au <Input type="date" className="w-40" value={to} min={from || undefined} max={today} onChange={(e) => set({ to: e.target.value || null, page: null })} />
          </label>
        </div>
      )}

      {reversed ? (
        <InlineNotice tone="warning">La date de fin précède la date de début. Corrigez la période pour voir les transactions.</InlineNotice>
      ) : (
        <div className="border-t-2 border-ink">
          {transactions.isPending ? (
            <SkeletonRows rows={10} />
          ) : transactions.isError ? (
            <ErrorState className="mt-4" error={transactions.error} onRetry={() => transactions.refetch()} />
          ) : transactions.data.results.length === 0 ? (
            filtered ? (
              <EmptyState
                title="Aucune transaction ne correspond"
                description="Élargissez la période ou retirez un filtre."
                action={
                  <Button variant="outline" onClick={clear}>
                    Tout effacer
                  </Button>
                }
              />
            ) : (
              <EmptyState title="Aucune transaction enregistrée" description="Le premier dépôt apparaîtra ici." action={<ButtonLink href="/dashboard/transactions/new?type=DEPOSIT">Nouveau dépôt</ButtonLink>} />
            )
          ) : (
            <TransactionTable rows={transactions.data.results} dimmed={transactions.isPlaceholderData} />
          )}
          {transactions.data && <Pagination page={page} pageSize={PAGE_SIZE} count={transactions.data.count} disabled={transactions.isPlaceholderData} onPageChange={(p) => set({ page: p === 1 ? null : p })} />}
        </div>
      )}

      <Dialog open={picking} onClose={() => setPicking(false)} title="Transactions d'un client">
        <ClientPicker
          autoFocus
          listClassName="max-h-[46vh]"
          onSelect={(c) => {
            setPicking(false);
            set({ client: c.id, page: null });
          }}
        />
      </Dialog>
    </>
  );
}
