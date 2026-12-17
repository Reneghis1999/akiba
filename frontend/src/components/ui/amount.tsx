import { cn } from "@/lib/cn";
import { formatAmount } from "@/lib/money";
import type { DecimalString, TransactionType } from "@/types/api";

/** Large editorial amount: figure + small currency suffix. */
export function Amount({ value, className, currencyClassName }: { value: DecimalString | bigint; className?: string; currencyClassName?: string }) {
  return (
    <span className={cn("tabular whitespace-nowrap", className)}>
      {formatAmount(value, { currency: false })}
      <span className={cn("ml-1.5 text-[0.42em] font-semibold tracking-[0.12em] opacity-70", currencyClassName)}>FCFA</span>
    </span>
  );
}

/** Signed amount for ledgers: deposits +, withdrawals −. */
export function SignedAmount({ value, type, className }: { value: DecimalString; type: TransactionType; className?: string }) {
  const deposit = type === "DEPOSIT";
  return (
    <span className={cn("tabular whitespace-nowrap font-semibold", deposit ? "text-success" : "text-ink", className)}>
      {deposit ? "+" : "−"}
      {formatAmount(value)}
    </span>
  );
}
