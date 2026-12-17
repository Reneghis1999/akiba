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
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { useClient, useTransaction } from "@/hooks/queries";
import { cn } from "@/lib/cn";
import { formatDateTime, fullName, shortRef, TYPE_LABEL } from "@/lib/format";

export default function TransactionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const tx = useTransaction(id);
  const client = useClient(tx.data?.client);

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
        index={`Transaction · ${shortRef(t.id)}`}
        title={`${TYPE_LABEL[t.transaction_type]} du ${formatDateTime(t.created_at)}`}
        crumbs={[{ label: "Transactions", href: "/dashboard/transactions" }, { label: shortRef(t.id) }]}
        actions={
          <>
            <ButtonLink href={`/dashboard/receipts/${t.id}`} variant="prune"><FileText className="size-4" aria-hidden />Reçu</ButtonLink>
            <ButtonLink href={`/dashboard/receipts/${t.id}?print=1`} variant="outline"><Printer className="size-4" aria-hidden />Imprimer</ButtonLink>
          </>
        }
      />

      <div className="grid gap-10 lg:grid-cols-12">
        <section className={cn("rounded-[10px] p-6 md:p-8 lg:col-span-5", deposit ? "bg-success-bg" : "bg-sand")}>
          <TransactionTypeTag type={t.transaction_type} />
          <div className="mt-5">
            <Amount value={t.amount} className={cn("font-display text-[46px] leading-none font-bold tracking-[-0.04em]", deposit ? "text-success" : "text-prune-deep")} />
          </div>
          <p className="mt-3 text-[13.5px] text-ink-muted">{deposit ? "Crédité sur le" : "Débité du"} portefeuille du client.</p>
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
                { label: "Référence", value: t.id, mono: true },
                { label: "Type", value: TYPE_LABEL[t.transaction_type] },
                { label: "Date et heure", value: formatDateTime(t.created_at) },
                { label: "Agent", value: <AgentLabel id={t.performed_by} /> },
              ]}
            />
          </section>
          <section aria-labelledby="tx-client">
            <SectionTitle aside={<Link href={`/dashboard/clients/${t.client}`} className="font-medium text-prune hover:underline">Fiche client</Link>}>
              <span id="tx-client">Client et portefeuille</span>
            </SectionTitle>
            <DataList
              items={[
                { label: "Client", value: client.data ? fullName(client.data) : client.isPending ? <Skeleton className="ml-auto h-4 w-32" /> : "Non accessible" },
                { label: "Téléphone", value: client.data?.phone_number ?? "—" },
                { label: "Identifiant client", value: t.client, mono: true },
                { label: "Identifiant wallet", value: t.wallet, mono: true },
              ]}
            />
          </section>
          <p className="text-[12px] leading-relaxed text-ink-muted">
            Solde avant / après opération et nom de l&apos;agent : non fournis par <code className="font-mono">TransactionSerializer</code> (voir API_CONTRACT.md).
          </p>
        </div>
      </div>
    </div>
  );
}
