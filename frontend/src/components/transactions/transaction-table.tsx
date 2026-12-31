"use client";

import Link from "next/link";

import { SignedAmount } from "@/components/ui/amount";
import { TypeMark } from "@/components/ui/badge";
import { breakable, cellLink, LinkRow, Table, Td, Th } from "@/components/ui/table";
import { cn } from "@/lib/cn";
import { formatDate, formatTime, TYPE_LABEL } from "@/lib/format";
import { formatAmount } from "@/lib/money";
import type { Transaction } from "@/types/api";
import { AgentLabel } from "./agent-label";

const WIDE = "@max-[790px]:hidden";
const WIDEST = "@max-[930px]:hidden";

/**
 * Ledger of operations. It follows the width of its own frame, not of the window:
 * agent, then reference give way first, then the table becomes a two-line list.
 * Amount and balance are always visible.
 */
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
  // Each column left out makes room for the agent earlier.
  const agentClass = showReference ? WIDEST : showClient ? "@max-[810px]:hidden" : "@max-[680px]:hidden";
  const tableClass = showClient ? "@min-[640px]:block" : "@min-[560px]:block";
  const listClass = showClient ? "@min-[640px]:hidden" : "@min-[560px]:hidden";
  return (
    <div className={cn("@container transition-opacity", dimmed && "opacity-55")} aria-busy={dimmed || undefined}>
      <div className={cn("hidden", tableClass)}>
        <Table label="Opérations">
          <thead>
            <tr>
              <Th>Date</Th>
              {showReference && <Th className={WIDE}>Référence</Th>}
              {showClient && <Th>Client</Th>}
              <Th>Opération</Th>
              <Th right>Montant</Th>
              {showBalance && <Th right>Solde après</Th>}
              {showAgent && <Th className={agentClass}>Agent</Th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <LinkRow key={t.id} href={href(t)}>
                <Td className="tabular whitespace-nowrap">
                  <Link href={href(t)} className={cellLink}>
                    {formatDate(t.created_at)} <span className="font-normal text-ink-soft">{formatTime(t.created_at)}</span>
                  </Link>
                </Td>
                {showReference && (
                  <Td className={cn("font-mono text-[13px] whitespace-nowrap", WIDE)}>{t.reference}</Td>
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
                <Td right className="whitespace-nowrap">
                  <SignedAmount value={t.amount} type={t.transaction_type} />
                </Td>
                {showBalance && (
                  <Td right className="whitespace-nowrap">
                    {formatAmount(t.balance_after)}
                  </Td>
                )}
                {showAgent && (
                  <Td className={cn(breakable, agentClass)}>
                    <AgentLabel agent={t.performed_by} />
                  </Td>
                )}
              </LinkRow>
            ))}
          </tbody>
        </Table>
      </div>

      <ul className={cn("divide-y divide-line", listClass)}>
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
