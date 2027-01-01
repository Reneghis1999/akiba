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

/** The unit is written once, in the head of the column. */
const Unit = () => <span className="font-normal opacity-80">FCFA</span>;
const bare = { currency: false };

/**
 * Ledger of operations, written like a savings book: money in and money out each
 * have their own column, so the day is read by its two coloured bands.
 * It follows the width of its own frame, not of the window: agent, then reference
 * give way first, then the table becomes a two-line list. Amount and balance stay.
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
  // Each column left out makes room for the next one earlier.
  const referenceClass = "@max-[760px]:hidden";
  const agentClass = showReference ? "@max-[900px]:hidden" : showClient ? "@max-[740px]:hidden" : "@max-[600px]:hidden";
  const tableClass = showClient ? "@min-[620px]:block" : "@min-[520px]:block";
  const listClass = showClient ? "@min-[620px]:hidden" : "@min-[520px]:hidden";
  return (
    <div className={cn("@container transition-opacity", dimmed && "opacity-55")} aria-busy={dimmed || undefined}>
      <div className={cn("hidden", tableClass)}>
        <Table label="Opérations">
          <thead>
            <tr>
              <Th>Date</Th>
              {showReference && <Th className={referenceClass}>Référence</Th>}
              {showClient && <Th>Client</Th>}
              <Th right movement="deposit">
                Dépôt <Unit />
              </Th>
              <Th right movement="withdrawal">
                Retrait <Unit />
              </Th>
              {showBalance && (
                <Th right>
                  Solde après <Unit />
                </Th>
              )}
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
                {showReference && <Td className={cn("font-mono text-[13px] whitespace-nowrap", referenceClass)}>{t.reference}</Td>}
                {showClient && (
                  <Td>
                    <Link href={`/dashboard/clients/${t.client.id}`} className={cellLink}>
                      {t.client.full_name}
                    </Link>
                  </Td>
                )}
                {(["DEPOSIT", "WITHDRAWAL"] as const).map((type) => (
                  <Td key={type} right movement={type === "DEPOSIT" ? "deposit" : "withdrawal"} className="font-semibold whitespace-nowrap">
                    {t.transaction_type === type && (
                      <>
                        <span className="sr-only">{TYPE_LABEL[type]} </span>
                        {formatAmount(t.amount, bare)}
                      </>
                    )}
                  </Td>
                ))}
                {showBalance && (
                  <Td right className="whitespace-nowrap">
                    {formatAmount(t.balance_after, bare)}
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
            <Link href={href(t)} className="flex min-h-16 items-center gap-3 py-2.5 active:bg-canvas">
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
