import { Fragment } from "react";

import { cn } from "@/lib/cn";
import type { DecimalString, Transaction } from "@/types/api";
import { Figure } from "./amount";

export interface Term {
  label: string;
  value: DecimalString;
  /** Sign written before the term; the last term is always introduced by "=". */
  sign?: "+" | "−";
  tone?: "deposit" | "withdrawal";
  note?: React.ReactNode;
}

/**
 * The AKIBA signature: every balance movement is written as the check a cashier does.
 * Terms come from the API as they are. Nothing is added up here.
 */
export function Equation({ terms, inverse, size = "md", className }: { terms: Term[]; inverse?: boolean; size?: "md" | "lg"; className?: string }) {
  return (
    <dl
      className={cn(
        "grid gap-y-3 md:grid-rows-[auto_auto_auto] md:gap-x-5 md:gap-y-0",
        terms.length === 3 ? "md:grid-cols-[1fr_auto_1fr_auto_1.15fr]" : "md:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1.25fr]",
        className,
      )}
    >
      {terms.map((t, i) => {
        const last = i === terms.length - 1;
        const operator = i === 0 ? "" : last ? "=" : t.sign;
        const bar = t.tone === "deposit" ? (inverse ? "bg-sky" : "bg-royal") : t.tone === "withdrawal" ? (inverse ? "bg-gold" : "bg-brass") : null;
        const soft = inverse ? "text-sky" : "text-ink-soft";
        return (
          <Fragment key={t.label}>
            {operator && (
              <span aria-hidden className={cn("figure hidden font-medium md:row-start-2 md:block md:self-baseline", size === "lg" ? "text-[28px]" : "text-[22px]", soft)}>
                {operator}
              </span>
            )}
            {/* Label, figure and note share the grid rows, so every figure sits on one baseline. */}
            <div
              className={cn(
                "flex min-w-0 items-baseline justify-between gap-3 md:row-span-3 md:row-start-1 md:grid md:grid-rows-subgrid md:gap-0",
                last && "border-t pt-3 md:border-0 md:pt-0",
                inverse ? "border-white/25" : "border-line-strong",
              )}
            >
              <dt className={cn("flex items-center gap-1.5 text-[13px]", soft)}>
                {bar && <span aria-hidden className={cn("h-3 w-1", bar)} />}
                <span>{t.label}</span>
              </dt>
              <dd className="md:self-baseline">
                <span aria-hidden className="figure mr-1 md:hidden">
                  {operator}
                </span>
                <Figure
                  value={t.value}
                  className={cn(size === "lg" ? (last ? "text-[26px] xl:text-[40px]" : "text-[20px] xl:text-[28px]") : last ? "text-[20px] md:text-[26px]" : "text-[18px] md:text-[22px]", "leading-tight")}
                />
              </dd>
              {t.note && <dd className={cn("hidden text-[13px] md:block", soft)}>{t.note}</dd>}
            </div>
          </Fragment>
        );
      })}
    </dl>
  );
}

/** Balance before, amount, balance after, for one recorded or previewed operation. */
export function operationTerms(t: Pick<Transaction, "transaction_type" | "amount" | "balance_before" | "balance_after">): Term[] {
  const deposit = t.transaction_type === "DEPOSIT";
  return [
    { label: "Solde avant", value: t.balance_before },
    { label: deposit ? "Dépôt" : "Retrait", value: t.amount, sign: deposit ? "+" : "−", tone: deposit ? "deposit" : "withdrawal" },
    { label: "Solde après", value: t.balance_after },
  ];
}
