"use client";

import Link from "next/link";

import { SignedAmount } from "@/components/ui/amount";
import { TypeMark } from "@/components/ui/badge";
import { cellLink, LinkRow, Table, Td, Th } from "@/components/ui/table";
import { cn } from "@/lib/cn";
import { formatDate, formatTime, TYPE_LABEL } from "@/lib/format";
import { formatAmount } from "@/lib/money";
import type { Transaction } from "@/types/api";
import { AgentLabel } from "./agent-label";

/** Ledger of operations: a table from md up, a two-line list on phones. */
export function TransactionTable({
  rows,
  showClient = true,
  showAgent = true,
  showReference = true,
  showBalance = true,
  dimmed,
  href = (t) => `/dashboard/transactions/${t.id}`,
}: {
  rows: Transaction[];
  showClient?: boolean;
  showAgent?: boolean;
  showReference?: boolean;
  showBalance?: boolean;
  /** The next page is loading: the current rows stay visible. */
  dimmed?: boolean;
  href?: (t: Transaction) => string;
}) {
  return (
    <div className={cn("transition-opacity", dimmed && "opacity-55")} aria-busy={dimmed || undefined}>
      <div className="hidden md:block">
        <Table label="Opérations">
          <thead>
            <tr>
              <Th>Date</Th>
              {showReference && <Th>Référence</Th>}
              {showClient && <Th>Client</Th>}
              <Th>Opération</Th>
              <Th right>Montant</Th>
              {showBalance && <Th right>Solde après</Th>}
              {showAgent && <Th>Agent</Th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <LinkRow key={t.id} href={href(t)}>
                <Td className="tabular whitespace-nowrap">
                  {showReference ? (
                    <>
                      {formatDate(t.created_at)} <span className="text-ink-soft">{formatTime(t.created_at)}</span>
                    </>
                  ) : (
                    <Link href={href(t)} className={cellLink}>
                      {formatDate(t.created_at)} <span className="font-normal text-ink-soft">{formatTime(t.created_at)}</span>
                    </Link>
                  )}
                </Td>
                {showReference && (
                  <Td>
                    <Link href={href(t)} className="font-mono text-[13px] whitespace-nowrap underline-offset-4 hover:underline">
                      {t.reference}
                    </Link>
                  </Td>
                )}
                {showClient && (
                  <Td>
                    <Link href={`/dashboard/clients/${t.client.id}`} className={cellLink}>
                      {t.client.full_name}
                    </Link>
                  </Td>
                )}
                <Td>
                  <TypeMark type={t.transaction_type} />
                </Td>
                <Td right>
                  <SignedAmount value={t.amount} type={t.transaction_type} />
                </Td>
                {showBalance && (
                  <Td right className="whitespace-nowrap">
                    {formatAmount(t.balance_after)}
                  </Td>
                )}
                {showAgent && (
                  <Td className="whitespace-nowrap">
                    <AgentLabel agent={t.performed_by} />
                  </Td>
                )}
              </LinkRow>
            ))}
          </tbody>
        </Table>
      </div>

      <ul className="divide-y divide-line md:hidden">
        {rows.map((t) => (
          <li key={t.id}>
            <Link href={href(t)} className="flex min-h-16 items-center gap-3 px-4 py-2.5 active:bg-canvas">
              <TypeMark type={t.transaction_type} label={false} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{showClient ? t.client.full_name : TYPE_LABEL[t.transaction_type]}</span>
                <span className="tabular block text-[13px] text-ink-soft">
                  {formatDate(t.created_at)}, {formatTime(t.created_at)}
                </span>
              </span>
              <span className="text-right">
                <SignedAmount value={t.amount} type={t.transaction_type} className="block" />
                <span className="tabular block text-[13px] text-ink-soft">{formatAmount(t.balance_after)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
