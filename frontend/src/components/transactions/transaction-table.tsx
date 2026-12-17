"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { SignedAmount } from "@/components/ui/amount";
import { Skeleton } from "@/components/ui/skeleton";
import { useClientsById } from "@/hooks/queries";
import { cn } from "@/lib/cn";
import { fullName, relativeDay, shortRef } from "@/lib/format";
import type { Transaction } from "@/types/api";
import { AgentLabel } from "./agent-label";
import { TransactionTypeTag } from "./transaction-type";

function ClientCell({ id, entry }: { id: string; entry?: { client?: { first_name: string; last_name: string; phone_number: string }; failed: boolean; loading: boolean } }) {
  if (entry?.loading) return <Skeleton className="h-3.5 w-28" />;
  if (entry?.client) {
    return (
      <span className="block min-w-0">
        <span className="block truncate font-medium text-ink">{fullName(entry.client)}</span>
        <span className="block truncate text-[12px] text-ink-muted tabular">{entry.client.phone_number}</span>
      </span>
    );
  }
  return <span className="font-mono text-[12px] text-ink-muted">{shortRef(id)}</span>;
}

/**
 * Ledger table. Client names are resolved from `/clients/{id}/` (cached) because the
 * transaction serializer only carries the client UUID.
 */
export function TransactionTable({
  transactions,
  showClient = true,
  compact = false,
  className,
}: {
  transactions: Transaction[];
  showClient?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const clients = useClientsById(showClient ? transactions.map((t) => t.client) : []);

  return (
    <div className={cn("w-full", className)}>
      {/* Desktop / tablet */}
      <table className="hidden w-full text-left text-sm md:table">
        <thead>
          <tr className="border-b border-prune-deep/80 text-[11px] uppercase tracking-[0.12em] text-ink-muted">
            <th scope="col" className="py-2.5 pr-4 font-medium">Référence</th>
            {showClient && <th scope="col" className="py-2.5 pr-4 font-medium">Client</th>}
            <th scope="col" className="py-2.5 pr-4 font-medium">Type</th>
            <th scope="col" className="py-2.5 pr-4 text-right font-medium">Montant</th>
            {!compact && <th scope="col" className="py-2.5 pr-4 font-medium">Agent</th>}
            <th scope="col" className="py-2.5 pr-2 font-medium">Date</th>
            <th scope="col" className="w-6"><span className="sr-only">Ouvrir</span></th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((t) => (
            <tr key={t.id} className="group relative border-b border-line transition-colors hover:bg-warm-white">
              <td className="py-3 pr-4">
                <Link href={`/dashboard/transactions/${t.id}`} className="font-mono text-[12.5px] text-prune after:absolute after:inset-0 hover:underline" title={t.id}>
                  {shortRef(t.id)}
                </Link>
              </td>
              {showClient && (
                <td className="max-w-[220px] py-3 pr-4">
                  <ClientCell id={t.client} entry={clients.get(t.client)} />
                </td>
              )}
              <td className="py-3 pr-4"><TransactionTypeTag type={t.transaction_type} /></td>
              <td className="py-3 pr-4 text-right"><SignedAmount value={t.amount} type={t.transaction_type} /></td>
              {!compact && <td className="py-3 pr-4"><AgentLabel id={t.performed_by} /></td>}
              <td className="py-3 pr-2 whitespace-nowrap text-[13px] text-ink-muted">{relativeDay(t.created_at)}</td>
              <td className="py-3 text-ink-muted"><ChevronRight className="size-4 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden /></td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Mobile: ledger lines */}
      <ul className="divide-y divide-line border-y border-line md:hidden">
        {transactions.map((t) => (
          <li key={t.id}>
            <Link href={`/dashboard/transactions/${t.id}`} className="flex items-center gap-3 py-3 active:bg-warm-white">
              <div className="min-w-0 flex-1">
                {showClient ? <ClientCell id={t.client} entry={clients.get(t.client)} /> : <TransactionTypeTag type={t.transaction_type} />}
                <p className="mt-0.5 text-[12px] text-ink-muted">
                  {showClient && <>{t.transaction_type === "DEPOSIT" ? "Dépôt" : "Retrait"} · </>}
                  {relativeDay(t.created_at)} · <span className="font-mono">{shortRef(t.id)}</span>
                </p>
              </div>
              <SignedAmount value={t.amount} type={t.transaction_type} className="text-[14px]" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
