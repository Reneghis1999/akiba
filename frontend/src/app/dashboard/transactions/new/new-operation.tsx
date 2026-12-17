"use client";

import { ShieldCheck } from "lucide-react";

import { ClientPicker } from "@/components/clients/client-picker";
import { OperationFlow, StepRail } from "@/components/transactions/operation-flow";
import { PageHeader } from "@/components/ui/page-header";
import { SkeletonRows } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { useClient } from "@/hooks/queries";
import { useUrlState } from "@/hooks/use-url-state";
import { pushRecent } from "@/lib/recent-clients";

const rules = [
  "Le solde affiché est celui du serveur, relu avant la vérification.",
  "Un retrait supérieur au solde est signalé ici et refusé par le backend.",
  "Chaque opération exige une confirmation explicite.",
  "Le bouton de validation est verrouillé pendant le traitement : pas de double opération.",
  "Une opération validée est définitive : ni modification, ni suppression.",
];

export function NewOperation() {
  const { params, set } = useUrlState();
  const clientId = params.get("client") ?? undefined;
  const type = params.get("type") === "WITHDRAWAL" ? "WITHDRAWAL" : "DEPOSIT";
  const client = useClient(clientId);

  return (
    <div>
      <PageHeader
        index="04 — Journal · Opération"
        title={type === "WITHDRAWAL" ? "Nouveau retrait" : "Nouveau dépôt"}
        description="Sélection du client, consultation du solde, montant, récapitulatif, confirmation."
        crumbs={[{ label: "Transactions", href: "/dashboard/transactions" }, { label: "Nouvelle opération" }]}
      />

      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {!clientId ? (
            <div className="rounded-[10px] border border-line bg-paper p-5 md:p-7">
              <div className="mb-5">
                <StepRail steps={["Client", "Montant", "Vérification", "Résultat"]} current={0} />
              </div>
              <h2 className="mb-4 text-lg font-semibold text-ink">Quel client ?</h2>
              <ClientPicker autoFocus onSelect={(c) => set({ client: c.id })} />
            </div>
          ) : client.isPending ? (
            <SkeletonRows rows={5} />
          ) : client.isError ? (
            <ErrorState error={client.error} onRetry={() => client.refetch()} />
          ) : (
            <OperationFlow
              key={`${client.data.id}-${type}`}
              client={client.data}
              initialType={type}
              onChangeClient={() => set({ client: null })}
              onFinished={() => pushRecent(client.data.id)}
            />
          )}
        </div>

        <aside className="lg:col-span-4 lg:col-start-9">
          <div className="border-l-2 border-graphite pl-5">
            <ShieldCheck className="size-5 text-graphite" aria-hidden />
            <h2 className="mt-3 font-display text-[17px] font-semibold text-ink">Règles de l&apos;opération</h2>
            <ol className="mt-4 space-y-3">
              {rules.map((r, i) => (
                <li key={r} className="grid grid-cols-[24px_1fr] text-[13.5px] leading-relaxed text-ink-muted">
                  <span className="font-mono text-[11px] text-emerald">{String(i + 1).padStart(2, "0")}</span>
                  {r}
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
