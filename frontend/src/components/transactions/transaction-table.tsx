"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { Amount, SignedAmount } from "@/components/ui/amount";
import { cn } from "@/lib/cn";
import { relativeDay } from "@/lib/format";
import type { ClientSummary, Transaction } from "@/types/api";
import { AgentLabel } from "./agent-label";
import { TransactionTypeTag } from "./transaction-type";

function ClientCell({ client }: { client: ClientSummary }) {
  return (
    <span className="block min-w-0">
      <span className="block truncate font-medium text-ink">{client.full_name}</span>
      <span className="block truncate text-[12px] text-ink-muted tabular">{client.phone_number}</span>
    </span>
  );
}

/** Ledger table: every row carries the client, the operator and the resulting balance. */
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
  return (
    <div className={cn("w-full", className)}>
      {/* Desktop / tablet */}
      <table className="hidden w-full text-left text-sm md:table">
        <thead>
          <tr className="border-b border-night/80 text-[11px] uppercase tracking-[0.12em] text-ink-muted">
            <th scope="col" className="py-2.5 pr-4 font-medium">Référence</th>
            {showClient && <th scope="col" className="py-2.5 pr-4 font-medium">Client</th>}
            <th scope="col" className="py-2.5 pr-4 font-medium">Type</th>
            <th scope="col" className="py-2.5 pr-4 text-right font-medium">Montant</th>
            {!compact && <th scope="col" className="py-2.5 pr-4 text-right font-medium">Solde après</th>}
            {!compact && <th scope="col" className="py-2.5 pr-4 font-medium">Agent</th>}
            <th scope="col" className="py-2.5 pr-2 font-medium">Date</th>
            <th scope="col" className="w-6"><span className="sr-only">Ouvrir</span></th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((t) => (
            <tr key={t.id} className="group relative border-b border-line transition-colors hover:bg-paper">
              <td className="py-3 pr-4">
                <Link href={`/dashboard/transactions/${t.id}`} className="whitespace-nowrap font-mono text-[12.5px] text-graphite after:absolute after:inset-0 hover:underline">
                  {t.reference}
                </Link>
              </td>
              {showClient && (
                <td className="max-w-[220px] py-3 pr-4">
                  <ClientCell client={t.client} />
                </td>
              )}
              <td className="py-3 pr-4"><TransactionTypeTag type={t.transaction_type} /></td>
              <td className="py-3 pr-4 text-right"><SignedAmount value={t.amount} type={t.transaction_type} /></td>
              {!compact && (
                <td className="py-3 pr-4 text-right text-[13px] text-ink-muted">
                  <Amount value={t.balance_after} currencyClassName="text-[9.5px]" />
                </td>
              )}
              {!compact && <td className="py-3 pr-4 text-[13px]"><AgentLabel agent={t.performed_by} /></td>}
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
            <Link href={`/dashboard/transactions/${t.id}`} className="flex items-center gap-3 py-3 active:bg-paper">
              <div className="min-w-0 flex-1">
                {showClient ? <ClientCell client={t.client} /> : <TransactionTypeTag type={t.transaction_type} />}
                <p className="mt-0.5 text-[12px] text-ink-muted">
                  {showClient && <>{t.transaction_type === "DEPOSIT" ? "Dépôt" : "Retrait"} · </>}
                  {relativeDay(t.created_at)} · <span className="font-mono">{t.reference}</span>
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
