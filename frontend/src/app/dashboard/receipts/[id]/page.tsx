"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download, Printer } from "lucide-react";

import { ReceiptView } from "@/components/documents/receipt-view";
import { Button } from "@/components/ui/button";
import { Breadcrumbs } from "@/components/ui/page-header";
import { SkeletonRows } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { useClient, useTransaction } from "@/hooks/queries";
import { buildReceiptPdf, type ReceiptData } from "@/lib/documents";
import { fullName, shortRef } from "@/lib/format";
import { downloadBytes } from "@/lib/pdf";
import { useSession } from "@/providers/session-provider";

export default function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const search = useSearchParams();
  const me = useSession();
  const tx = useTransaction(id);
  const client = useClient(tx.data?.client);
  const [generatedAt] = useState(() => new Date());
  const printed = useRef(false);

  const clientSettled = !tx.data || !client.isPending;
  const data: ReceiptData | null = useMemo(() => {
    if (!tx.data || !clientSettled) return null;
    return {
      transaction: tx.data,
      client: client.data ?? null,
      agentName: tx.data.performed_by === me.id ? fullName(me) || me.email : null,
      generatedAt,
    };
  }, [tx.data, client.data, clientSettled, me, generatedAt]);

  useEffect(() => {
    if (data && search.get("print") && !printed.current) {
      printed.current = true;
      const id = window.setTimeout(() => window.print(), 300);
      return () => window.clearTimeout(id);
    }
  }, [data, search]);

  return (
    <div>
      <div className="no-print mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Breadcrumbs items={[{ label: "Documents", href: "/dashboard/receipts" }, { label: "Transaction", href: `/dashboard/transactions/${id}` }, { label: `Reçu ${shortRef(id)}` }]} />
          <h1 className="mt-2 text-2xl font-semibold text-ink">Reçu de transaction</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => window.print()} disabled={!data}>
            <Printer className="size-4" aria-hidden /> Imprimer
          </Button>
          <Button
            variant="prune"
            disabled={!data}
            onClick={() => data && downloadBytes(buildReceiptPdf(data), `recu-akiba-${shortRef(id)}.pdf`, "application/pdf")}
          >
            <Download className="size-4" aria-hidden /> Télécharger le PDF
          </Button>
        </div>
      </div>

      {tx.isPending ? (
        <SkeletonRows rows={8} />
      ) : tx.isError ? (
        <ErrorState error={tx.error} onRetry={() => tx.refetch()} />
      ) : !data ? (
        <SkeletonRows rows={8} />
      ) : (
        <>
          {client.isError && (
            <p className="no-print mb-4 text-center text-[12.5px] text-ink-muted">Nom du client non accessible : seul son identifiant figure sur le reçu.</p>
          )}
          <ReceiptView data={data} />
        </>
      )}
    </div>
  );
}
