import { cn } from "@/lib/cn";
import { isMoneyIn } from "@/lib/format";
import { formatAmount } from "@/lib/money";
import type { DecimalString, TransactionType } from "@/types/api";

/** Large amount in the narrow width, with a small currency unit. */
export function Figure({ value, className }: { value: DecimalString; className?: string }) {
  return (
    <span className={cn("figure", className)}>
      {formatAmount(value, { currency: false })}
      <span className="ml-[0.35em] text-[max(0.42em,12px)] font-medium tracking-normal opacity-75">FCFA</span>
    </span>
  );
}

/** Amount of an operation in a list: + for money in, − for money out. */
export function SignedAmount({ value, type, className }: { value: DecimalString; type: TransactionType; className?: string }) {
  return (
    <span className={cn("tabular font-semibold whitespace-nowrap", className)}>
      {isMoneyIn(type) ? "+" : "−"}
      {formatAmount(value)}
    </span>
  );
}
