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
    <div className="max-w-[720px]">
      <PageHeader title={type === "WITHDRAWAL" ? "Nouveau retrait" : "Nouveau dépôt"} crumbs={[{ label: "Transactions", href: "/dashboard/transactions" }, { label: "Nouvelle opération" }]} />

      {!clientId ? (
        <section>
          <h2 className="mb-2 text-[16px] font-semibold">Pour quel client ?</h2>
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
        <section>
          <div className="mb-5 flex items-center justify-between gap-4 border-y-2 border-ink py-3">
            <div className="min-w-0">
              <p className="truncate text-[16px] font-semibold">{client.data.full_name}</p>
              <p className="tabular text-[13px] text-ink-soft">{formatPhone(client.data.phone_number)}</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => set({ client: null })}>
              Changer de client
            </Button>
          </div>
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
        </section>
      )}
    </div>
  );
}
