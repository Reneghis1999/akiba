import { cn } from "@/lib/cn";
import { isMoneyIn, TYPE_LABEL } from "@/lib/format";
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

/** Width from which the terms stand on one line, by number of terms. `sheet`: no side padding at the edges of a document. */
const LAYOUT = {
  3: { row: "@min-[480px]:grid-cols-[1fr_1fr_1.1fr]", cell: "@min-[480px]:grid @min-[480px]:py-3.5", noted: "@min-[480px]:block", sheet: "@min-[480px]:px-3 @min-[480px]:first:pl-0 @min-[480px]:last:pr-0" },
  4: { row: "@min-[640px]:grid-cols-[1fr_1fr_1fr_1.3fr]", cell: "@min-[640px]:grid @min-[640px]:py-4", noted: "@min-[640px]:block", sheet: "@min-[640px]:px-3 @min-[640px]:first:pl-0 @min-[640px]:last:pr-0" },
  5: { row: "@min-[820px]:grid-cols-[1fr_1fr_1fr_1fr_1.3fr]", cell: "@min-[820px]:grid @min-[820px]:py-4", noted: "@min-[820px]:block", sheet: "@min-[820px]:px-3 @min-[820px]:first:pl-0 @min-[820px]:last:pr-0" },
};

const TINT = { deposit: "bg-royal-wash", withdrawal: "bg-brass-wash" };
const INK = { deposit: "text-royal-deep", withdrawal: "text-brass-deep" };
const BAR = { deposit: "bg-royal", withdrawal: "bg-brass" };

/**
 * The AKIBA signature: every balance movement is written as the check a cashier does,
 * with the same blue and brass columns as the ledger below it.
 * Terms come from the API as they are. Nothing is added up here.
 *
 * It follows the width of its own frame: one line when there is room, one row per term otherwise.
 * `sheet` is the version of the printed documents, drawn like their PDF.
 */
export function Equation({ terms, size = "md", sheet, className }: { terms: Term[]; size?: "md" | "lg"; sheet?: boolean; className?: string }) {
  const { row, cell, noted, sheet: edges } = LAYOUT[terms.length as keyof typeof LAYOUT];
  return (
    <div className={cn("@container", className)}>
      <dl className={cn("grid grid-cols-1", row)}>
        {terms.map((t, i) => {
          const last = i === terms.length - 1;
          const operator = i === 0 ? "" : last ? "=" : t.sign;
          const soft = t.tone && !sheet ? INK[t.tone] : "text-ink-soft";
          return (
            // Label, figure and note share the grid rows, so every figure sits on one baseline.
            <div key={t.label} className={cn("row-span-3 flex min-w-0 grid-rows-subgrid items-baseline justify-between gap-x-3 gap-y-0 py-2.5", cell, sheet ? edges : "px-3", t.tone && !sheet && TINT[t.tone])}>
              <dt className={cn("flex items-baseline gap-1.5 text-[13px]", t.tone && !sheet && "font-medium", soft)}>
                {t.tone && sheet && <span aria-hidden className={cn("h-3 w-1 self-center", BAR[t.tone])} />}
                {t.label}
              </dt>
              <dd
                className={cn(
                  "leading-tight",
                  size === "lg"
                    ? last
                      ? "text-[24px] @min-[900px]:text-[40px]"
                      : "text-[20px] @min-[900px]:text-[28px]"
                    : last
                      ? "text-[20px] @min-[480px]:text-[26px]"
                      : "text-[18px] @min-[480px]:text-[22px]",
                )}
              >
                {operator && (
                  <span aria-hidden className={cn("figure mr-[0.3em] font-medium", soft)}>
                    {operator}
                  </span>
                )}
                <Figure value={t.value} />
              </dd>
              {t.note && <dd className={cn("hidden text-[13px]", noted, soft)}>{t.note}</dd>}
            </div>
          );
        })}
      </dl>
    </div>
  );
}

/** Balance before, amount, balance after, for one recorded or previewed operation. */
export function operationTerms(t: Pick<Transaction, "transaction_type" | "amount" | "balance_before" | "balance_after">): Term[] {
  const incoming = isMoneyIn(t.transaction_type);
  return [
    { label: "Solde avant", value: t.balance_before },
    { label: TYPE_LABEL[t.transaction_type], value: t.amount, sign: incoming ? "+" : "−", tone: incoming ? "deposit" : "withdrawal" },
    { label: "Solde après", value: t.balance_after },
  ];
}
