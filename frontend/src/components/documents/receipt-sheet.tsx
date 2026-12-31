import { Logo } from "@/components/brand/logo";
import { Figure } from "@/components/ui/amount";
import { DataList } from "@/components/ui/data-list";
import { Equation, operationTerms } from "@/components/ui/equation";
import { cn } from "@/lib/cn";
import { formatDateTime, formatPhone } from "@/lib/format";
import type { Transaction } from "@/types/api";

/** Screen and print version of the receipt. The PDF drawn by Django has the same content and layout. */
export function ReceiptSheet({ transaction: t }: { transaction: Transaction }) {
  const deposit = t.transaction_type === "DEPOSIT";
  return (
    <article className="print-sheet max-w-[620px] border border-line-strong bg-paper p-5 sm:p-10" aria-label={`Reçu ${t.reference}`}>
      <div className="flex items-start justify-between gap-4">
        <Logo />
        <div className="text-right">
          <p className="text-[18px] leading-tight font-semibold">Reçu de {deposit ? "dépôt" : "retrait"}</p>
          <p className="font-mono text-[13px] text-ink-soft">{t.reference}</p>
        </div>
      </div>
      <div className={cn("mt-7 px-5 py-4 text-paper", deposit ? "bg-royal" : "bg-brass")}>
        <p>{deposit ? "Montant déposé" : "Montant retiré"}</p>
        <Figure value={t.amount} className="text-[30px] leading-tight sm:text-[40px]" />
      </div>
      <Equation terms={operationTerms(t)} className="mt-6" />
      <DataList
        className="mt-6 border-t border-line-strong"
        items={[
          { label: "Client", value: <strong className="font-semibold">{t.client.full_name}</strong> },
          { label: "Téléphone", value: <span className="tabular">{formatPhone(t.client.phone_number)}</span> },
          { label: "Wallet", value: t.wallet, mono: true },
          { label: "Date et heure", value: <span className="tabular">{formatDateTime(t.created_at)}</span> },
          { label: "Agent", value: t.performed_by.full_name },
        ]}
      />
      <p className="mt-6 text-[13px] text-ink-soft">Reçu établi à partir de la transaction enregistrée par AKIBA sous cette référence.</p>
    </article>
  );
}
