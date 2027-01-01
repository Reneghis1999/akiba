"use client";

import Link from "next/link";

import { SignedAmount } from "@/components/ui/amount";
import { TypeMark } from "@/components/ui/badge";
import { breakable, cellLink, LinkRow, Table, Td, Th } from "@/components/ui/table";
import { cn } from "@/lib/cn";
import { describeOperation, formatDate, formatTime, isMoneyIn } from "@/lib/format";
import { formatAmount } from "@/lib/money";
import type { Transaction } from "@/types/api";
import { AgentLabel } from "./agent-label";

/** The unit is written once, in the head of the column. */
const Unit = () => <span className="font-normal opacity-80">FCFA</span>;
const bare = { currency: false };
const incoming = (t: Transaction) => isMoneyIn(t.transaction_type);

/**
 * Ledger of operations, written like a savings book: money in and money out each
 * have their own column, so the day is read by its two coloured bands. The line
 * of a transfer also names the other client.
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
  const agentClass = showReference ? "@max-[900px]:hidden" : "@max-[740px]:hidden";
  return (
    <div className={cn("@container transition-opacity", dimmed && "opacity-55")} aria-busy={dimmed || undefined}>
      <div className={"hidden @min-[620px]:block"}>
        <Table label="Opérations">
          <thead>
            <tr>
              <Th>Date</Th>
              {showReference && <Th className={referenceClass}>Référence</Th>}
              <Th>{showClient ? "Client" : "Opération"}</Th>
              <Th right movement="deposit">
                Entrée <Unit />
              </Th>
              <Th right movement="withdrawal">
                Sortie <Unit />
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
                <Td className={breakable}>
                  {showClient ? (
                    <>
                      <Link href={`/dashboard/clients/${t.client.id}`} className={cellLink}>
                        {t.client.full_name}
                      </Link>
                      <span className={cn("block text-[13px] text-ink-soft", !t.counterparty && "sr-only")}>{describeOperation(t)}</span>
                    </>
                  ) : (
                    describeOperation(t)
                  )}
                </Td>
                <Td right movement="deposit" className="font-semibold whitespace-nowrap">
                  {incoming(t) && formatAmount(t.amount, bare)}
                </Td>
                <Td right movement="withdrawal" className="font-semibold whitespace-nowrap">
                  {!incoming(t) && formatAmount(t.amount, bare)}
                </Td>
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

      <ul className={"divide-y divide-line @min-[620px]:hidden"}>
        {rows.map((t) => (
          <li key={t.id}>
            <Link href={href(t)} className="flex min-h-16 items-center gap-3 py-2.5 active:bg-canvas">
              <TypeMark type={t.transaction_type} label={false} />
              <span className="min-w-0 flex-1">
                <span className={cn("block font-medium", showClient && "truncate")}>{showClient ? t.client.full_name : describeOperation(t)}</span>
                {showClient && t.counterparty && <span className="block text-[13px]">{describeOperation(t)}</span>}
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
