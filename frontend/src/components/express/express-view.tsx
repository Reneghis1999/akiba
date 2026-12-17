"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Clock3, Command, History, Trash2, X, Zap } from "lucide-react";

import { OperationFlow } from "@/components/transactions/operation-flow";
import { SignedAmount, Amount } from "@/components/ui/amount";
import { StatusBadge } from "@/components/ui/badge";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useClient, useClients, useClientsById, useLastActivity, useWallet } from "@/hooks/queries";
import { useDebounced } from "@/hooks/use-debounced";
import { useUrlState } from "@/hooks/use-url-state";
import { cn } from "@/lib/cn";
import { fullName, initials, relativeDay, TYPE_LABEL } from "@/lib/format";
import { clearRecent, getRecentServerSnapshot, getRecentSnapshot, pushRecent, removeRecent, subscribeRecent, type RecentEntry } from "@/lib/recent-clients";
import type { Client, TransactionType } from "@/types/api";

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
}

function ResultRow({ client, active, onSelect, meta }: { client: Client; active: boolean; onSelect: () => void; meta?: React.ReactNode }) {
  return (
    <button
      onClick={onSelect}
      aria-pressed={active}
      className={cn(
        "flex w-full items-center gap-3 rounded-[6px] px-3 py-2.5 text-left transition-colors",
        active ? "bg-prune text-warm-white" : "hover:bg-warm-white",
      )}
    >
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-full font-display text-[12px] font-bold", active ? "bg-sand text-prune-deep" : "bg-sand text-prune-deep")}>{initials(client)}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium">{fullName(client)}</span>
        <span className={cn("block truncate text-[12.5px] tabular", active ? "text-sand/75" : "text-ink-muted")}>{client.phone_number}</span>
      </span>
      {meta}
      {!client.is_active && !active && <StatusBadge active={false} />}
    </button>
  );
}

function RecentList({ entries, selected, onSelect, onRemove }: { entries: RecentEntry[]; selected?: string; onSelect: (c: Client) => void; onRemove: (id: string) => void }) {
  const map = useClientsById(entries.map((e) => e.id));
  return (
    <ul className="space-y-0.5">
      {entries.map((e) => {
        const entry = map.get(e.id);
        if (entry?.loading) return <li key={e.id} className="px-3 py-2.5"><Skeleton className="h-9 w-full" /></li>;
        if (!entry?.client) {
          return (
            <li key={e.id} className="flex items-center justify-between px-3 py-2 text-[12.5px] text-ink-muted">
              Client inaccessible
              <button onClick={() => onRemove(e.id)} className="rounded p-1 hover:bg-sand/60" aria-label="Retirer de l'historique"><X className="size-3.5" /></button>
            </li>
          );
        }
        const client = entry.client;
        return (
          <li key={e.id}>
            <ResultRow client={client} active={selected === client.id} onSelect={() => onSelect(client)} />
          </li>
        );
      })}
    </ul>
  );
}

function SelectedClient({ client, onOperate, onClose }: { client: Client; onOperate: (t: TransactionType) => void; onClose: () => void }) {
  const wallet = useWallet(client.id);
  const last = useLastActivity(client.id);
  return (
    <div className="overflow-hidden rounded-[10px] border border-line bg-warm-white">
      <div className="flex items-start gap-4 border-b border-line p-5 md:p-6">
        <span className="grid size-14 shrink-0 place-items-center rounded-full bg-prune font-display text-[18px] font-bold text-warm-white">{initials(client)}</span>
        <div className="min-w-0 flex-1">
          <h2 className="flex flex-wrap items-center gap-2 text-[24px] leading-tight font-semibold text-ink">
            {fullName(client)} {!client.is_active && <StatusBadge active={false} />}
          </h2>
          <p className="mt-1 text-[14px] text-ink-muted tabular">{client.phone_number}</p>
          <p className="mt-0.5 font-mono text-[11.5px] break-all text-ink-muted">{client.id}</p>
        </div>
        <button onClick={onClose} className="rounded p-1.5 text-ink-muted hover:bg-sand-light hover:text-ink" aria-label="Fermer la fiche (Échap)">
          <X className="size-5" />
        </button>
      </div>

      <div className="grid sm:grid-cols-2">
        <div className="border-b border-line p-5 sm:border-r sm:border-b-0 md:p-6">
          <p className="text-[12px] uppercase tracking-[0.14em] text-ink-muted">Solde du wallet</p>
          <div className="mt-2 min-h-10">
            {wallet.isError ? (
              <ErrorState error={wallet.error} compact onRetry={() => wallet.refetch()} />
            ) : wallet.data ? (
              <Amount value={wallet.data.balance} className="font-display text-[34px] leading-none font-bold text-prune-deep" />
            ) : (
              <Skeleton className="h-9 w-40" />
            )}
          </div>
        </div>
        <div className="p-5 md:p-6">
          <p className="flex items-center gap-1.5 text-[12px] uppercase tracking-[0.14em] text-ink-muted"><Clock3 className="size-3.5" aria-hidden />Dernière activité</p>
          <div className="mt-2 min-h-10">
            {last.isPending ? (
              <Skeleton className="h-9 w-48" />
            ) : last.isError ? (
              <p className="text-[13px] text-ink-muted">Indisponible.</p>
            ) : last.data ? (
              <Link href={`/dashboard/transactions/${last.data.id}`} className="block hover:underline">
                <SignedAmount value={last.data.amount} type={last.data.transaction_type} className="text-[18px]" />
                <span className="block text-[12.5px] text-ink-muted">{TYPE_LABEL[last.data.transaction_type]} · {relativeDay(last.data.created_at)}</span>
              </Link>
            ) : (
              <p className="text-[13px] text-ink-muted">Aucune opération visible.</p>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-line bg-sand-light/60 p-4">
        <button onClick={() => onOperate("DEPOSIT")} className="group flex items-center justify-between rounded-[8px] bg-signal px-4 py-4 text-left text-warm-white transition-colors hover:bg-signal-hover">
          <span className="flex items-center gap-2.5 font-semibold"><ArrowDownLeft className="size-5" aria-hidden />Dépôt</span>
          <kbd className="rounded border border-white/30 px-1.5 font-mono text-[11px] text-white/80">D</kbd>
        </button>
        <button onClick={() => onOperate("WITHDRAWAL")} className="group flex items-center justify-between rounded-[8px] bg-prune px-4 py-4 text-left text-warm-white transition-colors hover:bg-prune-deep">
          <span className="flex items-center gap-2.5 font-semibold"><ArrowUpRight className="size-5" aria-hidden />Retrait</span>
          <kbd className="rounded border border-white/30 px-1.5 font-mono text-[11px] text-white/80">R</kbd>
        </button>
      </div>
      <div className="flex justify-between gap-3 px-5 py-3 text-[12.5px]">
        <Link href={`/dashboard/clients/${client.id}`} className="font-medium text-prune hover:underline">Fiche complète</Link>
        <Link href={`/dashboard/clients/${client.id}/statement`} className="font-medium text-prune hover:underline">Relevé</Link>
      </div>
    </div>
  );
}

export function ExpressView() {
  const { params, set } = useUrlState();
  const selectedId = params.get("client") ?? undefined;
  const opParam = params.get("op");
  const operation: TransactionType | null = opParam === "DEPOSIT" || opParam === "WITHDRAWAL" ? opParam : null;

  const [search, setSearch] = useState("");
  const debounced = useDebounced(search.trim(), 200);
  const searching = debounced.length >= 2;
  const results = useClients({ page: 1, search: debounced, pageSize: 10 }, searching);
  const selected = useClient(selectedId);
  const recent = useSyncExternalStore(subscribeRecent, getRecentSnapshot, getRecentServerSnapshot);
  const searchRef = useRef<HTMLInputElement>(null);

  // Record the consultation in the local "recent" store (ids only).
  useEffect(() => {
    if (selected.data) pushRecent(selected.data.id);
  }, [selected.data]);

  const select = useCallback((c: Client) => set({ client: c.id, op: null }), [set]);
  const close = useCallback(() => {
    set({ client: null, op: null });
    requestAnimationFrame(() => searchRef.current?.focus());
  }, [set]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "/" && !isTyping(e.target)) {
        e.preventDefault();
        searchRef.current?.focus();
        return;
      }
      if (!selectedId || operation || isTyping(e.target)) return;
      if (e.key === "d" || e.key === "D") set({ op: "DEPOSIT" });
      if (e.key === "r" || e.key === "R") set({ op: "WITHDRAWAL" });
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId, operation, set, close]);

  return (
    <div>
      <header className="mb-7 flex flex-col gap-4 rounded-[10px] bg-prune-deep px-5 py-5 text-warm-white md:flex-row md:items-center md:justify-between md:px-7">
        <div className="flex items-center gap-4">
          <span className="grid size-11 place-items-center rounded-[8px] bg-signal"><Zap className="size-5" aria-hidden /></span>
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-sand/60">Mode opérateur</p>
            <h1 className="text-[26px] leading-tight font-semibold">AKIBA Express</h1>
          </div>
        </div>
        <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-[12px] text-sand/70" aria-label="Raccourcis clavier">
          <li><kbd className="mr-1.5 inline-flex items-center gap-0.5 rounded border border-white/20 px-1.5 font-mono text-[10.5px]"><Command className="size-2.5" aria-hidden />K</kbd>recherche globale</li>
          <li><kbd className="mr-1.5 rounded border border-white/20 px-1.5 font-mono text-[10.5px]">/</kbd>rechercher ici</li>
          <li><kbd className="mr-1.5 rounded border border-white/20 px-1.5 font-mono text-[10.5px]">D</kbd>dépôt</li>
          <li><kbd className="mr-1.5 rounded border border-white/20 px-1.5 font-mono text-[10.5px]">R</kbd>retrait</li>
          <li><kbd className="mr-1.5 rounded border border-white/20 px-1.5 font-mono text-[10.5px]">Échap</kbd>fermer</li>
        </ul>
      </header>

      <div className="grid gap-8 lg:grid-cols-12">
        <section aria-label="Recherche client" className={cn("lg:col-span-5", selectedId && "hidden lg:block")}>
          <SearchInput
            ref={searchRef}
            label="Rechercher un client par nom ou téléphone"
            value={search}
            onChange={setSearch}
            placeholder="Nom ou téléphone…"
            kbd="/"
            autoFocus={!selectedId}
            className="[&_input]:h-12 [&_input]:text-[15px]"
          />

          <div className="mt-4">
            {searching ? (
              results.isPending ? (
                <SkeletonRows rows={4} />
              ) : results.isError ? (
                <ErrorState error={results.error} compact onRetry={() => results.refetch()} />
              ) : results.data.results.length === 0 ? (
                <EmptyState title="Aucun client" description={`Rien ne correspond à « ${debounced} ».`} />
              ) : (
                <>
                  <p className="mb-2 px-1 font-mono text-[10.5px] uppercase tracking-[0.2em] text-ink-muted">
                    {results.data.count} résultat{results.data.count > 1 ? "s" : ""}
                  </p>
                  <ul className={cn("space-y-0.5", results.isPlaceholderData && "opacity-60")}>
                    {results.data.results.map((c) => (
                      <li key={c.id}>
                        <ResultRow client={c} active={c.id === selectedId} onSelect={() => select(c)} />
                      </li>
                    ))}
                  </ul>
                </>
              )
            ) : recent.length > 0 ? (
              <>
                <div className="mb-2 flex items-center justify-between px-1">
                  <p className="flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.2em] text-ink-muted"><History className="size-3" aria-hidden />Consultés récemment</p>
                  <button
                    onClick={clearRecent}
                    className="inline-flex items-center gap-1 text-[12px] text-ink-muted hover:text-ink"
                  >
                    <Trash2 className="size-3" aria-hidden />Effacer
                  </button>
                </div>
                <RecentList entries={recent} selected={selectedId} onSelect={select} onRemove={removeRecent} />
                <p className="mt-3 px-1 text-[11.5px] text-ink-muted">Seuls les identifiants sont conservés sur ce poste, jamais les soldes ni les coordonnées.</p>
              </>
            ) : (
              <p className="px-1 text-[13.5px] leading-relaxed text-ink-muted">Saisissez au moins deux caractères du nom ou du numéro de téléphone.</p>
            )}
          </div>
        </section>

        <section aria-label="Client sélectionné" className="lg:col-span-7">
          {!selectedId ? (
            <div className="flex h-full min-h-72 flex-col justify-center rounded-[10px] border border-dashed border-line p-8">
              <p className="font-display text-[22px] font-semibold text-prune-deep">Prêt pour le guichet.</p>
              <p className="mt-2 max-w-md text-[14px] leading-relaxed text-ink-muted">
                Retrouvez un client, vérifiez son solde, lancez un dépôt ou un retrait. Chaque opération passe par un récapitulatif et une confirmation.
              </p>
            </div>
          ) : selected.isPending ? (
            <SkeletonRows rows={5} />
          ) : selected.isError ? (
            <ErrorState error={selected.error} onRetry={() => selected.refetch()} />
          ) : operation ? (
            <div>
              <button onClick={() => set({ op: null })} className="mb-3 text-[13px] font-medium text-prune hover:underline">← Retour à la fiche express</button>
              <OperationFlow
                key={`${selected.data.id}-${operation}`}
                client={selected.data}
                initialType={operation}
                compact
                onChangeClient={close}
                onFinished={() => pushRecent(selected.data.id)}
              />
            </div>
          ) : (
            <>
              <button onClick={close} className="mb-3 text-[13px] font-medium text-prune hover:underline lg:hidden">← Recherche</button>
              <SelectedClient client={selected.data} onOperate={(t) => set({ op: t })} onClose={close} />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
