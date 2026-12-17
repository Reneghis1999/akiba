"use client";

import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, RefreshCw } from "lucide-react";

import { Amount } from "@/components/ui/amount";
import { buttonClass } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { useWallet } from "@/hooks/queries";
import { cn } from "@/lib/cn";
import { formatDateTime, formatTime } from "@/lib/format";

/** Wallet balance as returned by Django — read-only, never computed client-side. */
export function WalletPanel({ clientId, className, actions = true }: { clientId: string; className?: string; actions?: boolean }) {
  const wallet = useWallet(clientId);

  return (
    <section id="wallet" aria-label="Portefeuille" className={cn("scroll-mt-24 rounded-[10px] bg-night p-6 text-paper", className)}>
      <div className="flex items-center justify-between">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-mist/60">Portefeuille électronique</p>
        <button
          onClick={() => wallet.refetch()}
          disabled={wallet.isFetching}
          className="rounded p-1 text-mist/60 hover:bg-white/10 hover:text-paper disabled:opacity-50"
          aria-label="Actualiser le solde"
        >
          <RefreshCw className={cn("size-4", wallet.isFetching && "animate-spin")} />
        </button>
      </div>

      {wallet.isError ? (
        <ErrorState error={wallet.error} onRetry={() => wallet.refetch()} compact className="mt-5 border-white/10 bg-white/[0.04] [&_p]:text-mist [&_p:first-child]:text-paper" />
      ) : (
        <>
          <p className="mt-5 text-[12px] text-mist/60">Solde disponible</p>
          <div className="mt-1 min-h-[52px]">
            {wallet.data ? (
              <Amount value={wallet.data.balance} className="font-display text-[42px] leading-none font-bold tracking-[-0.04em]" currencyClassName="text-mist" />
            ) : (
              <Skeleton className="h-11 w-56 bg-white/10" />
            )}
          </div>
          <dl className="mt-6 space-y-2 border-t border-white/12 pt-4 text-[12.5px]">
            <div className="flex justify-between gap-4">
              <dt className="text-mist/55">Identifiant</dt>
              <dd className="truncate font-mono text-mist/90" title={wallet.data?.id}>{wallet.data?.id ?? "—"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-mist/55">Ouvert le</dt>
              <dd className="text-mist/90">{wallet.data ? formatDateTime(wallet.data.created_at) : "—"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-mist/55">Dernière mise à jour</dt>
              <dd className="text-mist/90">{wallet.data ? formatDateTime(wallet.data.updated_at) : "—"}</dd>
            </div>
          </dl>
          {wallet.dataUpdatedAt > 0 && <p className="mt-3 text-[11px] text-night-muted">Lu sur le serveur à {formatTime(new Date(wallet.dataUpdatedAt).toISOString())}</p>}
        </>
      )}

      {actions && (
        <div className="mt-6 grid grid-cols-2 gap-2">
          <Link href={`/dashboard/transactions/new?client=${clientId}&type=DEPOSIT`} className={buttonClass("primary", "md", "w-full")}>
            <ArrowDownLeft className="size-4" aria-hidden /> Dépôt
          </Link>
          <Link href={`/dashboard/transactions/new?client=${clientId}&type=WITHDRAWAL`} className={buttonClass("inverse", "md", "w-full")}>
            <ArrowUpRight className="size-4" aria-hidden /> Retrait
          </Link>
        </div>
      )}
    </section>
  );
}
