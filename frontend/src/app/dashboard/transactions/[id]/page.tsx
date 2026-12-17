"use client";

import { use } from "react";
import Link from "next/link";
import { FileText, Lock, Printer } from "lucide-react";

import { AgentLabel } from "@/components/transactions/agent-label";
import { TransactionTypeTag } from "@/components/transactions/transaction-type";
import { Amount } from "@/components/ui/amount";
import { ButtonLink } from "@/components/ui/button";
import { DataList } from "@/components/ui/data-list";
import { PageHeader, SectionTitle } from "@/components/ui/page-header";
import { SkeletonRows } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { useTransaction } from "@/hooks/queries";
import { cn } from "@/lib/cn";
import { formatDateTime, TYPE_LABEL } from "@/lib/format";
import { formatAmount } from "@/lib/money";

export default function TransactionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const tx = useTransaction(id);

  if (tx.isPending) return <SkeletonRows rows={6} />;
  if (tx.isError) {
    return (
      <div>
        <PageHeader title="Transaction" crumbs={[{ label: "Transactions", href: "/dashboard/transactions" }, { label: "Détail" }]} />
        <ErrorState error={tx.error} onRetry={() => tx.refetch()} />
      </div>
    );
  }

  const t = tx.data;
  const deposit = t.transaction_type === "DEPOSIT";

  return (
    <div>
      <PageHeader
        index={`Transaction · ${t.reference}`}
        title={`${TYPE_LABEL[t.transaction_type]} du ${formatDateTime(t.created_at)}`}
        crumbs={[{ label: "Transactions", href: "/dashboard/transactions" }, { label: t.reference }]}
        actions={
          <>
            <ButtonLink href={`/dashboard/receipts/${t.id}`} variant="graphite"><FileText className="size-4" aria-hidden />Reçu</ButtonLink>
            <ButtonLink href={`/dashboard/receipts/${t.id}?print=1`} variant="outline"><Printer className="size-4" aria-hidden />Imprimer</ButtonLink>
          </>
        }
      />

      <div className="grid gap-10 lg:grid-cols-12">
        <section className={cn("rounded-[10px] p-6 md:p-8 lg:col-span-5", deposit ? "bg-success-bg" : "bg-mist")}>
          <TransactionTypeTag type={t.transaction_type} />
          <div className="mt-5">
            <Amount value={t.amount} className={cn("font-display text-[46px] leading-none font-bold tracking-[-0.04em]", deposit ? "text-success" : "text-night")} />
          </div>
          <p className="mt-3 text-[13.5px] text-ink-muted">{deposit ? "Crédité sur le" : "Débité du"} portefeuille de {t.client.full_name}.</p>
          <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-[8px] border border-ink/10 bg-ink/10 text-[13px]">
            <div className="bg-paper/70 p-3">
              <dt className="text-ink-muted">Solde avant</dt>
              <dd className="mt-0.5 font-semibold tabular text-ink">{formatAmount(t.balance_before)}</dd>
            </div>
            <div className="bg-paper p-3">
              <dt className="text-ink-muted">Solde après</dt>
              <dd className="mt-0.5 font-semibold tabular text-night">{formatAmount(t.balance_after)}</dd>
            </div>
          </dl>
          <div className="mt-8 flex items-start gap-2 border-t border-ink/10 pt-4 text-[12.5px] text-ink-muted">
            <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            Opération validée par le serveur. Elle ne peut être ni modifiée ni supprimée.
          </div>
        </section>

        <div className="space-y-8 lg:col-span-7">
          <section aria-labelledby="tx-ref">
            <SectionTitle><span id="tx-ref">Opération</span></SectionTitle>
            <DataList
              items={[
                { label: "Référence", value: t.reference, mono: true },
                { label: "Type", value: TYPE_LABEL[t.transaction_type] },
                { label: "Date et heure", value: formatDateTime(t.created_at) },
                { label: "Agent", value: <AgentLabel agent={t.performed_by} /> },
                { label: "Identifiant technique", value: t.id, mono: true },
              ]}
            />
          </section>
          <section aria-labelledby="tx-client">
            <SectionTitle aside={<Link href={`/dashboard/clients/${t.client.id}`} className="font-medium text-graphite hover:underline">Fiche client</Link>}>
              <span id="tx-client">Client et portefeuille</span>
            </SectionTitle>
            <DataList
              items={[
                { label: "Client", value: t.client.full_name },
                { label: "Téléphone", value: t.client.phone_number },
                { label: "Identifiant client", value: t.client.id, mono: true },
                { label: "Identifiant wallet", value: t.wallet, mono: true },
              ]}
            />
          </section>
        </div>
      </div>
    </div>
  );
}
