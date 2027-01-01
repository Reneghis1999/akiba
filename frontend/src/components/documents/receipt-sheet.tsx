import { Logo } from "@/components/brand/logo";
import { Figure } from "@/components/ui/amount";
import { DataList } from "@/components/ui/data-list";
import { Equation, operationTerms } from "@/components/ui/equation";
import { cn } from "@/lib/cn";
import { counterpartyItems, formatDateTime, formatPhone } from "@/lib/format";
import type { Transaction } from "@/types/api";

/** Same colours as the counter. A transfer is ink: no cash changes hands. */
const KIND = {
  DEPOSIT: { title: "dépôt", amount: "Montant déposé", block: "bg-royal" },
  WITHDRAWAL: { title: "retrait", amount: "Montant retiré", block: "bg-brass" },
  TRANSFER_OUT: { title: "transfert", amount: "Montant envoyé", block: "bg-ink" },
  TRANSFER_IN: { title: "transfert", amount: "Montant reçu", block: "bg-ink" },
};

/** Screen and print version of the receipt. The PDF drawn by Django has the same content and layout. */
export function ReceiptSheet({ transaction: t }: { transaction: Transaction }) {
  const kind = KIND[t.transaction_type];
  return (
    <article className="print-sheet w-full max-w-[620px] bg-paper p-5 shadow-sheet sm:p-10" aria-label={`Reçu ${t.reference}`}>
      <div className="flex items-start justify-between gap-4">
        <Logo />
        <div className="text-right">
          <p className="text-[18px] leading-tight font-semibold">Reçu de {kind.title}</p>
          <p className="font-mono text-[13px] text-ink-soft">{t.reference}</p>
        </div>
      </div>
      <div className={cn("mt-7 px-5 py-4 text-paper", kind.block)}>
        <p>{kind.amount}</p>
        <Figure value={t.amount} className="text-[30px] leading-tight sm:text-[40px]" />
      </div>
      <Equation sheet terms={operationTerms(t)} className="mt-4" />
      <DataList
        className="mt-6 border-t border-line-strong"
        items={[
          { label: "Client", value: <strong className="font-semibold">{t.client.full_name}</strong> },
          { label: "Téléphone", value: <span className="tabular">{formatPhone(t.client.phone_number)}</span> },
          ...counterpartyItems(t).map((i) => ({ ...i, value: <strong className="font-semibold">{i.value}</strong> })),
          { label: "Wallet", value: t.wallet, mono: true },
          { label: "Date et heure", value: <span className="tabular">{formatDateTime(t.created_at)}</span> },
          { label: "Agent", value: t.performed_by.full_name },
        ]}
      />
      <p className="mt-6 text-[13px] text-ink-soft">Reçu établi à partir de la transaction enregistrée par AKIBA sous cette référence.</p>
    </article>
  );
}
