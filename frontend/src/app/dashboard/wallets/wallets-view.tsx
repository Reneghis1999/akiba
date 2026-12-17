"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Wallet } from "lucide-react";

import { Amount } from "@/components/ui/amount";
import { StatusBadge } from "@/components/ui/badge";
import { Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useDashboard, useWallets } from "@/hooks/queries";
import { useDebounced } from "@/hooks/use-debounced";
import { useUrlState } from "@/hooks/use-url-state";
import { cn } from "@/lib/cn";
import { initials, relativeDay } from "@/lib/format";
import type { WalletFilters } from "@/lib/wallets";

const ORDERINGS: { value: NonNullable<WalletFilters["ordering"]>; label: string }[] = [
  { value: "-updated_at", label: "Dernier mouvement" },
  { value: "-balance", label: "Solde décroissant" },
  { value: "balance", label: "Solde croissant" },
  { value: "-created_at", label: "Ouverture récente" },
];

export function WalletsView() {
  const { params, set } = useUrlState();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const orderingParam = params.get("sort");
  const ordering = ORDERINGS.find((o) => o.value === orderingParam)?.value ?? "-updated_at";
  const [search, setSearch] = useState(params.get("q") ?? "");
  const debounced = useDebounced(search.trim(), 300);

  useEffect(() => {
    if ((params.get("q") ?? "") !== debounced) set({ q: debounced, page: null });
  }, [debounced, params, set]);

  const query = useWallets({ page, search: params.get("q") ?? "", ordering });
  const dashboard = useDashboard();
  const data = query.data;
  const outOfRange = query.isError && page > 1;
  useEffect(() => {
    if (outOfRange) set({ page: null });
  }, [outOfRange, set]);

  return (
    <div>
      <PageHeader
        index="03 — Portefeuilles"
        title="Wallets"
        description="Un wallet par client, ouvert automatiquement à 0 FCFA. Les soldes ne bougent que par dépôt ou retrait."
      />

      {dashboard.data && (
        <dl className="mb-8 grid grid-cols-2 border-y border-line sm:grid-cols-3">
          <div className="py-4 pr-4">
            <dt className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">Encours total</dt>
            <dd className="mt-1 font-display text-[26px] leading-tight font-semibold text-night">
              <Amount value={dashboard.data.total_balance} />
            </dd>
          </div>
          <div className="border-l border-line py-4 pl-4">
            <dt className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">Wallets</dt>
            <dd className="mt-1 font-display text-[26px] leading-tight font-semibold text-night tabular">{dashboard.data.total_wallets}</dd>
          </div>
          <div className="col-span-2 border-t border-line py-4 sm:col-span-1 sm:border-t-0 sm:border-l sm:pl-4">
            <dt className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">Périmètre</dt>
            <dd className="mt-1 text-[14px] text-ink">{dashboard.data.scope === "global" ? "Toute la plateforme" : "Vos clients"}</dd>
          </div>
        </dl>
      )}

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput label="Rechercher un titulaire" value={search} onChange={setSearch} placeholder="Nom ou téléphone du titulaire" className="sm:max-w-md sm:flex-1" />
        <div className="flex items-center gap-2 sm:ml-auto">
          <label htmlFor="wallet-sort" className="text-[13px] text-ink-muted">Trier</label>
          <Select id="wallet-sort" value={ordering} onChange={(e) => set({ sort: e.target.value === "-updated_at" ? null : e.target.value, page: null })} className="h-10 w-52">
            {ORDERINGS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </div>
      </div>

      {query.isPending ? (
        <SkeletonRows rows={8} />
      ) : query.isError && !outOfRange ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : data && data.results.length === 0 ? (
        <EmptyState
          icon={<Wallet className="size-6" />}
          title="Aucun wallet"
          description={params.get("q") ? `Aucun titulaire ne correspond à « ${params.get("q")} ».` : "Les wallets apparaissent dès qu'un client est enregistré."}
        />
      ) : data ? (
        <div className={cn("transition-opacity", query.isPlaceholderData && "opacity-60")}>
          <ul className="divide-y divide-line border-y border-line">
            {data.results.map((w) => (
              <li key={w.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[minmax(0,1fr)_12rem_11rem_5rem]">
                <Link href={`/dashboard/clients/${w.client.id}#wallet`} className="flex min-w-0 items-center gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-mist font-display text-[11.5px] font-bold text-night">{initials(w.client)}</span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-medium text-ink hover:underline">{w.client.full_name}</span>
                      {!w.client.is_active && <StatusBadge active={false} />}
                    </span>
                    <span className="block truncate text-[12.5px] text-ink-muted tabular">{w.client.phone_number}</span>
                  </span>
                </Link>
                <span className="hidden text-[13px] text-ink-muted sm:block">Mouvement : {relativeDay(w.updated_at)}</span>
                <span className="text-right">
                  <Amount value={w.balance} className="text-[15px] font-semibold text-night" currencyClassName="text-[10px]" />
                </span>
                <span className="col-span-2 flex items-center justify-end gap-1 sm:col-span-1">
                  <Link href={`/dashboard/transactions/new?client=${w.client.id}&type=DEPOSIT`} aria-label={`Dépôt pour ${w.client.full_name}`} className="rounded p-1.5 text-success hover:bg-mist/70"><ArrowDownLeft className="size-4" /></Link>
                  <Link href={`/dashboard/transactions/new?client=${w.client.id}&type=WITHDRAWAL`} aria-label={`Retrait pour ${w.client.full_name}`} className="rounded p-1.5 text-graphite hover:bg-mist/70"><ArrowUpRight className="size-4" /></Link>
                </span>
              </li>
            ))}
          </ul>
          <Pagination className="mt-5" page={page} pageSize={10} count={data.count} onPageChange={(p) => set({ page: p === 1 ? null : p })} disabled={query.isFetching} />
        </div>
      ) : null}
    </div>
  );
}
