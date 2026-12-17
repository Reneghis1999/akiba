"use client";

import { LogoMark } from "@/components/brand/logo";
import { Amount } from "@/components/ui/amount";
import { cn } from "@/lib/cn";
import { receiptRows, type ReceiptData } from "@/lib/documents";
import { formatDateTime } from "@/lib/format";

/** Screen + print version of a transaction receipt. Shows API fields only. */
export function ReceiptView({ data }: { data: ReceiptData }) {
  const t = data.transaction;
  const deposit = t.transaction_type === "DEPOSIT";
  return (
    <article className="print-area mx-auto w-full max-w-[640px] overflow-hidden rounded-[10px] border border-line bg-warm-white shadow-[0_24px_48px_-36px_rgba(48,32,42,0.5)]">
      <header className="flex items-center justify-between gap-4 bg-prune-deep px-7 py-6 text-warm-white">
        <span className="flex items-center gap-2.5">
          <LogoMark className="size-9" />
          <span className="font-display text-[24px] font-bold tracking-[-0.045em]">akiba</span>
        </span>
        <span className="text-right">
          <span className="block font-display text-[16px] font-semibold uppercase tracking-[0.04em]">{deposit ? "Reçu de dépôt" : "Reçu de retrait"}</span>
          <span className="block text-[11.5px] text-sand/70">Document opérationnel AKIBA</span>
        </span>
      </header>

      <div className="px-7 pt-7">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-ink-muted">Montant</p>
        <Amount value={t.amount} className={cn("mt-2 block font-display text-[46px] leading-none font-bold tracking-[-0.04em]", deposit ? "text-success" : "text-prune-deep")} />
        <p className="mt-2 text-[13px] text-ink-muted">{deposit ? "Crédité sur le portefeuille du client" : "Débité du portefeuille du client"}</p>
      </div>

      <dl className="mx-7 mt-6 border-t-2 border-prune-deep">
        {receiptRows(data).map((r) => (
          <div key={r.label} className="print-break-avoid flex flex-col gap-0.5 border-b border-dashed border-line py-2.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
            <dt className="shrink-0 text-[13px] text-ink-muted">{r.label}</dt>
            <dd className={cn("text-ink sm:text-right", r.mono ? "font-mono text-[12px] break-all" : "text-[14px] font-semibold")}>{r.value}</dd>
          </div>
        ))}
      </dl>

      <div className="mx-7 mt-6 rounded-[6px] bg-sand-light px-4 py-3 text-[12.5px] leading-relaxed">
        <p className="text-ink">Opération validée par le serveur AKIBA. Elle ne peut être ni modifiée ni supprimée.</p>
        <p className="text-ink-muted">Solde avant / après : non communiqué par l&apos;API au moment de l&apos;émission.</p>
      </div>

      <div className="mx-7 mt-10 grid grid-cols-2 gap-8 text-[12px] text-ink-muted">
        <div><p>Signature de l&apos;agent</p><div className="mt-10 border-b border-line" /></div>
        <div><p>Signature du client</p><div className="mt-10 border-b border-line" /></div>
      </div>

      <div className="perforation mt-8 h-3 print:hidden" aria-hidden />
      <footer className="flex flex-wrap justify-between gap-2 border-t border-line px-7 py-4 text-[11px] text-ink-muted">
        <span>Émis le {formatDateTime(data.generatedAt.toISOString())}</span>
        <span>akiba · épargne, réserve de valeur</span>
      </footer>
    </article>
  );
}
