"use client";

import { useRouter } from "next/navigation";

import { ClientPicker } from "@/components/clients/client-picker";
import { InactiveClientNotice, OperationFlow } from "@/components/transactions/operation-flow";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { SkeletonRows } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { useClient } from "@/hooks/queries";
import { useUrlState } from "@/hooks/use-url-state";
import { formatPhone } from "@/lib/format";
import { pushRecent } from "@/lib/recent-clients";

export function NewOperation() {
  const router = useRouter();
  const { params, set } = useUrlState();
  const clientId = params.get("client") ?? undefined;
  const type = params.get("type") === "WITHDRAWAL" ? "WITHDRAWAL" : "DEPOSIT";
  const client = useClient(clientId);

  return (
    <div className="mx-auto max-w-[720px]">
      <PageHeader title={type === "WITHDRAWAL" ? "Nouveau retrait" : "Nouveau dépôt"} crumbs={[{ label: "Transactions", href: "/dashboard/transactions" }, { label: "Nouvelle opération" }]} />

      {!clientId ? (
        <section className="rounded-panel border border-line-strong bg-paper p-4 md:p-6">
          <h2 className="mb-3 text-[16px] font-semibold">Pour quel client ?</h2>
          <ClientPicker autoFocus onSelect={(c) => set({ client: c.id })} listClassName="max-h-[52vh]" />
        </section>
      ) : client.isPending ? (
        <SkeletonRows rows={5} />
      ) : client.isError ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorState error={client.error} onRetry={() => client.refetch()} className="w-full" />
          <Button variant="outline" onClick={() => set({ client: null })}>
            Choisir un autre client
          </Button>
        </div>
      ) : (
        <section className="rounded-panel border border-line-strong bg-paper">
          <div className="flex items-center justify-between gap-4 border-b border-line px-4 py-3 md:px-6">
            <div className="min-w-0">
              <p className="truncate text-[16px] font-semibold">{client.data.full_name}</p>
              <p className="tabular text-[13px] text-ink-soft">{formatPhone(client.data.phone_number)}</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => set({ client: null })}>
              Changer de client
            </Button>
          </div>
          <div className="p-4 md:p-6">
            {client.data.is_active ? (
              <OperationFlow
                key={client.data.id}
                client={client.data}
                initialType={type}
                onDone={(tx) => pushRecent(tx.client.id)}
                onNext={{ label: "Voir la fiche client", run: () => router.push(`/dashboard/clients/${client.data.id}`) }}
              />
            ) : (
              <InactiveClientNotice />
            )}
          </div>
        </section>
      )}
    </div>
  );
}
