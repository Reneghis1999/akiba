"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Wallet } from "lucide-react";

import { Amount } from "@/components/ui/amount";
import { StatusBadge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, InlineNotice } from "@/components/ui/states";
import { useClients, useWallet } from "@/hooks/queries";
import { useDebounced } from "@/hooks/use-debounced";
import { useUrlState } from "@/hooks/use-url-state";
import { cn } from "@/lib/cn";
import { formatDate, fullName, initials, shortRef } from "@/lib/format";
import type { Client } from "@/types/api";

function WalletBalance({ clientId }: { clientId: string }) {
  const wallet = useWallet(clientId);
  if (wallet.isPending) return <Skeleton className="ml-auto h-4 w-24" />;
  if (wallet.isError) return <span className="text-[13px] text-signal">Indisponible</span>;
  return <Amount value={wallet.data.balance} className="font-semibold" currencyClassName="text-[10px]" />;
}

function WalletMeta({ clientId }: { clientId: string }) {
  const wallet = useWallet(clientId);
  if (!wallet.data) return <span className="text-ink-muted">—</span>;
  return (
    <span className="text-ink-muted">
      <span className="font-mono text-[12px]">W·{shortRef(wallet.data.id)}</span> · maj {formatDate(wallet.data.updated_at)}
    </span>
  );
}

function Actions({ client }: { client: Client }) {
  return (
    <span className="flex items-center justify-end gap-1">
      <Link href={`/dashboard/transactions/new?client=${client.id}&type=DEPOSIT`} aria-label={`Dépôt pour ${fullName(client)}`} className="rounded p-1.5 text-success hover:bg-sand/60"><ArrowDownLeft className="size-4" /></Link>
      <Link href={`/dashboard/transactions/new?client=${client.id}&type=WITHDRAWAL`} aria-label={`Retrait pour ${fullName(client)}`} className="rounded p-1.5 text-prune hover:bg-sand/60"><ArrowUpRight className="size-4" /></Link>
    </span>
  );
}

export function WalletsView() {
  const { params, set } = useUrlState();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [search, setSearch] = useState(params.get("q") ?? "");
  const debounced = useDebounced(search.trim(), 300);

  useEffect(() => {
    if ((params.get("q") ?? "") !== debounced) set({ q: debounced, page: null });
  }, [debounced, params, set]);

  const query = useClients({ page, search: params.get("q") ?? "", pageSize: 10 });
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
        description="Un wallet par client, ouvert à la création du client. Les soldes proviennent du serveur."
      />

      <InlineNotice className="mb-5">
        L&apos;API ne fournit pas de liste de wallets : chaque solde affiché est lu individuellement
        (<code className="font-mono text-[12px]">/wallets/&#123;client&#125;/</code>). Aucun total n&apos;est calculé ici ;
        le solde global figure sur le tableau de bord.
      </InlineNotice>

      <SearchInput label="Rechercher un titulaire" value={search} onChange={setSearch} placeholder="Nom, téléphone, email ou n° de pièce" className="mb-5 sm:max-w-md" />

      {query.isPending ? (
        <SkeletonRows rows={8} />
      ) : query.isError && !outOfRange ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : data && data.results.length === 0 ? (
        <EmptyState icon={<Wallet className="size-6" />} title="Aucun wallet" description={params.get("q") ? `Aucun titulaire ne correspond à « ${params.get("q")} ».` : "Les wallets apparaissent dès qu'un client est enregistré."} />
      ) : data ? (
        <div className={cn("transition-opacity", query.isPlaceholderData && "opacity-60")}>
          <ul className="divide-y divide-line border-y border-line">
            {data.results.map((c) => (
              <li key={c.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[minmax(0,1fr)_17rem_10rem_4.5rem]">
                <Link href={`/dashboard/clients/${c.id}#wallet`} className="flex min-w-0 items-center gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sand font-display text-[11.5px] font-bold text-prune-deep">{initials(c)}</span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-medium text-ink hover:text-prune hover:underline">{fullName(c)}</span>
                      {!c.is_active && <StatusBadge active={false} />}
                    </span>
                    <span className="block truncate text-[12.5px] text-ink-muted tabular">{c.phone_number}</span>
                  </span>
                </Link>
                <span className="hidden truncate text-[13px] sm:block"><WalletMeta clientId={c.id} /></span>
                <span className="text-right tabular"><WalletBalance clientId={c.id} /></span>
                <span className="col-span-2 sm:col-span-1"><Actions client={c} /></span>
              </li>
            ))}
          </ul>
          <Pagination className="mt-5" page={page} pageSize={10} count={data.count} onPageChange={(p) => set({ page: p === 1 ? null : p })} disabled={query.isFetching} />
        </div>
      ) : null}
    </div>
  );
}
