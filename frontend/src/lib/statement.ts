import { dayKey, formatDateTime, TYPE_LABEL } from "./format";
import { fromCents, toCents } from "./money";
import type { Transaction } from "@/types/api";

export interface StatementPeriod {
  /** inclusive, YYYY-MM-DD in Africa/Lome */
  from: string;
  /** inclusive, YYYY-MM-DD in Africa/Lome */
  to: string;
}

export interface StatementSummary {
  transactions: Transaction[];
  deposits: Transaction[];
  withdrawals: Transaction[];
  count: number;
  totalDeposits: bigint;
  totalWithdrawals: bigint;
  /** deposits − withdrawals over the period */
  netFlow: bigint;
  /** wallet balance at the start of the period (from the API's balance_before/after) */
  openingBalance: bigint;
  /** wallet balance at the end of the period */
  closingBalance: bigint;
}

export function filterByPeriod(transactions: Transaction[], period: StatementPeriod): Transaction[] {
  return transactions.filter((t) => {
    const key = dayKey(t.created_at);
    return key >= period.from && key <= period.to;
  });
}

/**
 * @param openingFallback balance before the period, used only when the period
 *   holds no operation (taken from the last operation before the period, or 0).
 */
export function summarize(transactions: Transaction[], openingFallback = 0n): StatementSummary {
  const sorted = [...transactions].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const openingBalance = first ? toCents(first.balance_before) : openingFallback;
  const closingBalance = last ? toCents(last.balance_after) : openingBalance;
  const deposits = sorted.filter((t) => t.transaction_type === "DEPOSIT");
  const withdrawals = sorted.filter((t) => t.transaction_type === "WITHDRAWAL");
  const sum = (list: Transaction[]) => list.reduce((acc, t) => acc + toCents(t.amount), 0n);
  const totalDeposits = sum(deposits);
  const totalWithdrawals = sum(withdrawals);
  return {
    transactions: sorted,
    deposits,
    withdrawals,
    count: sorted.length,
    totalDeposits,
    totalWithdrawals,
    netFlow: totalDeposits - totalWithdrawals,
    openingBalance,
    closingBalance,
  };
}

function csvCell(value: string): string {
  // Neutralise spreadsheet formula injection and quote when needed.
  const numeric = /^-?\d+(\.\d+)?$/.test(value);
  const safe = !numeric && /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** CSV with `;` separator (French Excel default) and a UTF-8 BOM. */
export function statementToCsv(
  summary: StatementSummary,
  meta: { clientName: string; clientId: string; walletId?: string; period: StatementPeriod; generatedAt: Date },
): string {
  const rows: string[][] = [
    ["Relevé de portefeuille AKIBA"],
    ["Client", meta.clientName],
    ["Identifiant client", meta.clientId],
    ...(meta.walletId ? [["Identifiant wallet", meta.walletId]] : []),
    ["Période", `${meta.period.from} au ${meta.period.to}`],
    ["Généré le", formatDateTime(meta.generatedAt.toISOString())],
    [],
    ["Solde d'ouverture (FCFA)", fromCents(summary.openingBalance)],
    [],
    ["Référence", "Date", "Type", "Montant (FCFA)", "Solde après (FCFA)", "Agent"],
    ...summary.transactions.map((t) => [
      t.reference,
      formatDateTime(t.created_at),
      TYPE_LABEL[t.transaction_type],
      `${t.transaction_type === "WITHDRAWAL" ? "-" : ""}${t.amount}`,
      t.balance_after,
      t.performed_by.full_name,
    ]),
    [],
    ["Nombre d'opérations", String(summary.count)],
    ["Total dépôts (FCFA)", fromCents(summary.totalDeposits)],
    ["Total retraits (FCFA)", fromCents(summary.totalWithdrawals)],
    ["Flux net (FCFA)", fromCents(summary.netFlow)],
    ["Solde de clôture (FCFA)", fromCents(summary.closingBalance)],
  ];
  return "\ufeff" + rows.map((r) => r.map(csvCell).join(";")).join("\r\n");
}
