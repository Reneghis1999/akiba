"use client";

import { use } from "react";
import { FileDown, Printer } from "lucide-react";

import { Desk } from "@/components/documents/desk";
import { ReceiptSheet } from "@/components/documents/receipt-sheet";
import { Button, ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { useDownloadReceipt, useTransaction } from "@/hooks/queries";

export default function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const transaction = useTransaction(id);
  const download = useDownloadReceipt();
  const { notify } = useToast();

  return (
    <>
      <PageHeader
        className="no-print"
        crumbs={[{ label: "Documents", href: "/dashboard/documents" }, { label: transaction.data?.reference ?? "Reçu" }]}
        title="Reçu"
        actions={
          transaction.data && (
            <>
              <ButtonLink href={`/dashboard/transactions/${id}`} variant="ghost">
                Voir la transaction
              </ButtonLink>
              <Button variant="outline" onClick={() => window.print()}>
                <Printer className="size-4" aria-hidden /> Imprimer
              </Button>
              <Button className="max-sm:order-first max-sm:basis-full" loading={download.isPending} onClick={() => download.mutate(id, { onError: (e) => notify({ tone: "error", title: "Reçu non téléchargé", description: e.message }) })}>
                {!download.isPending && <FileDown className="size-4" aria-hidden />} Télécharger le PDF
              </Button>
            </>
          )
        }
      />
      {transaction.isPending ? (
        <Skeleton className="h-[560px]" />
      ) : transaction.isError ? (
        <ErrorState error={transaction.error} onRetry={() => transaction.refetch()} className="max-w-[620px]" />
      ) : (
        <Desk>
          <ReceiptSheet transaction={transaction.data} />
        </Desk>
      )}
    </>
  );
}
