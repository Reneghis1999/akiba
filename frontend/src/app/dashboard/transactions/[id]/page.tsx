"use client";

import { use } from "react";
import Link from "next/link";
import { FileText } from "lucide-react";

import { AgentLabel } from "@/components/transactions/agent-label";
import { TypeMark } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { DataList } from "@/components/ui/data-list";
import { Equation, operationTerms } from "@/components/ui/equation";
import { PageHeader, textLink } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { useTransaction } from "@/hooks/queries";
import { counterpartyItems, formatDateTime, formatPhone, TYPE_LABEL } from "@/lib/format";
import { formatAmount } from "@/lib/money";

export default function TransactionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const transaction = useTransaction(id);
  const root = { label: "Transactions", href: "/dashboard/transactions" };

  if (transaction.isPending)
    return (
      <div role="status" aria-label="Chargement de la transaction">
        <Skeleton className="h-9 w-80" />
        <Skeleton className="mt-6 h-28 w-full max-w-[920px]" />
        <Skeleton className="mt-6 h-56 w-full max-w-[920px]" />
      </div>
    );
  if (transaction.isError)
    return (
      <>
        <PageHeader title="Transaction" crumbs={[root, { label: "Détail" }]} />
        <ErrorState error={transaction.error} onRetry={() => transaction.refetch()} />
      </>
    );

  const t = transaction.data;
  return (
    <div className="max-w-[920px]">
      <PageHeader
        crumbs={[root, { label: t.reference }]}
        title={`${TYPE_LABEL[t.transaction_type]} de ${formatAmount(t.amount)}`}
        description={formatDateTime(t.created_at)}
        actions={
          <ButtonLink href={`/dashboard/documents/receipts/${t.id}`}>
            <FileText className="size-4" aria-hidden /> Voir le reçu
          </ButtonLink>
        }
      />
      <section aria-label="Effet sur le solde" className="border-y-2 border-ink">
        <Equation terms={operationTerms(t)} />
      </section>
      <div className="mt-4">
        <DataList
          items={[
            { label: "Référence", value: t.reference, mono: true },
            { label: "Opération", value: <TypeMark type={t.transaction_type} /> },
            {
              label: "Client",
              value: (
                <Link href={`/dashboard/clients/${t.client.id}`} className={textLink}>
                  {t.client.full_name}
                </Link>
              ),
            },
            { label: "Téléphone", value: <span className="tabular">{formatPhone(t.client.phone_number)}</span> },
            ...counterpartyItems(t),
            { label: "Agent", value: <AgentLabel agent={t.performed_by} /> },
            { label: "Wallet", value: t.wallet, mono: true },
          ]}
        />
      </div>
      <p className="mt-4 text-[13px] text-ink-soft">Une transaction enregistrée est définitive. Pour corriger une erreur, passez {t.counterparty ? "un transfert" : "une opération"} inverse.</p>
    </div>
  );
}
