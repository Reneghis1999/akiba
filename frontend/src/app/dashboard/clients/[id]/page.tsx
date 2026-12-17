"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FileSpreadsheet, Pencil, Zap } from "lucide-react";

import { AgentLabel } from "@/components/transactions/agent-label";
import { TransactionTable } from "@/components/transactions/transaction-table";
import { StatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { DataList } from "@/components/ui/data-list";
import { PageHeader, SectionTitle } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Segmented } from "@/components/ui/segmented";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, InlineNotice } from "@/components/ui/states";
import { WalletPanel } from "@/components/wallets/wallet-panel";
import { useClient, useTransactions } from "@/hooks/queries";
import { DOCUMENT_LABEL, formatDateTime, formatPlainDate, fullName, GENDER_LABEL } from "@/lib/format";
import { useSession } from "@/providers/session-provider";
import type { TransactionType } from "@/types/api";

export default function ClientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const search = useSearchParams();
  const user = useSession();
  const client = useClient(id);
  const [page, setPage] = useState(1);
  const [type, setType] = useState<TransactionType | "ALL">("ALL");
  const history = useTransactions({ client: id, page, type: type === "ALL" ? undefined : type });

  if (client.isPending) return <SkeletonRows rows={8} />;
  if (client.isError) {
    return (
      <div>
        <PageHeader title="Fiche client" crumbs={[{ label: "Clients", href: "/dashboard/clients" }, { label: "Fiche" }]} />
        <ErrorState error={client.error} onRetry={() => client.refetch()} />
      </div>
    );
  }

  const c = client.data;

  return (
    <div>
      <PageHeader
        index={`Client · ${c.id.slice(0, 8).toUpperCase()}`}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {fullName(c)} <StatusBadge active={c.is_active} />
          </span>
        }
        description={<span className="tabular">{c.phone_number}{c.email ? ` · ${c.email}` : ""}</span>}
        crumbs={[{ label: "Clients", href: "/dashboard/clients" }, { label: fullName(c) }]}
        actions={
          <>
            <ButtonLink href={`/dashboard/express?client=${c.id}`} variant="outline"><Zap className="size-4 text-signal" aria-hidden />Express</ButtonLink>
            <ButtonLink href={`/dashboard/clients/${c.id}/statement`} variant="outline"><FileSpreadsheet className="size-4" aria-hidden />Relevé</ButtonLink>
            <ButtonLink href={`/dashboard/clients/${c.id}/edit`} variant="ghost"><Pencil className="size-4" aria-hidden />Modifier</ButtonLink>
          </>
        }
      />

      {search.get("created") && (
        <InlineNotice tone="success" title="Client enregistré" className="mb-6">
          Le serveur a ouvert son portefeuille. Solde initial affiché ci-dessous, tel que renvoyé par l&apos;API.
        </InlineNotice>
      )}
      {!c.is_active && (
        <InlineNotice tone="warning" className="mb-6">Ce client est inactif. Vérifiez sa situation avant toute opération.</InlineNotice>
      )}

      <div className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-5">
          <WalletPanel clientId={c.id} />

          <section aria-labelledby="identity">
            <SectionTitle><span id="identity">Identité</span></SectionTitle>
            <DataList
              items={[
                { label: "Prénom", value: c.first_name },
                { label: "Nom", value: c.last_name },
                { label: "Sexe", value: GENDER_LABEL[c.gender] },
                { label: "Date de naissance", value: formatPlainDate(c.birth_date) },
              ]}
            />
          </section>

          <section aria-labelledby="contact">
            <SectionTitle><span id="contact">Coordonnées</span></SectionTitle>
            <DataList
              items={[
                { label: "Téléphone", value: <span className="tabular">{c.phone_number}</span> },
                { label: "Email", value: c.email ?? "—" },
                { label: "Adresse", value: <span className="whitespace-pre-line">{c.address}</span> },
              ]}
            />
          </section>

          <section aria-labelledby="iddoc">
            <SectionTitle><span id="iddoc">Pièce d&apos;identité</span></SectionTitle>
            <DataList
              items={[
                { label: "Type", value: DOCUMENT_LABEL[c.identity_document_type] },
                { label: "Numéro", value: c.identity_document_number, mono: true },
              ]}
            />
          </section>

          <section aria-labelledby="meta">
            <SectionTitle><span id="meta">Dossier</span></SectionTitle>
            <DataList
              items={[
                { label: "Identifiant client", value: c.id, mono: true },
                { label: "Agent créateur", value: <AgentLabel id={c.created_by} /> },
                { label: "Créé le", value: formatDateTime(c.created_at) },
                { label: "Mis à jour le", value: formatDateTime(c.updated_at) },
              ]}
            />
          </section>
        </div>

        <section className="lg:col-span-7" aria-labelledby="history">
          <SectionTitle aside={<Link href={`/dashboard/clients/${c.id}/statement`} className="font-medium text-prune hover:underline">Relevé par période</Link>}>
            <span id="history">Historique des mouvements</span>
          </SectionTitle>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <Segmented
              label="Filtrer par type"
              value={type}
              onChange={(v) => {
                setType(v);
                setPage(1);
              }}
              options={[
                { value: "ALL", label: "Tout" },
                { value: "DEPOSIT", label: "Dépôts" },
                { value: "WITHDRAWAL", label: "Retraits" },
              ]}
            />
            {history.data && <span className="text-[13px] text-ink-muted tabular">{history.data.count} opération{history.data.count > 1 ? "s" : ""}</span>}
          </div>
          {user.role === "AGENT" && (
            <p className="mb-4 text-[12.5px] text-ink-muted">Seules les opérations que vous avez effectuées sont listées (règle d&apos;accès du backend).</p>
          )}
          {history.isPending ? (
            <SkeletonRows rows={6} />
          ) : history.isError ? (
            <ErrorState error={history.error} onRetry={() => history.refetch()} />
          ) : history.data.results.length === 0 ? (
            <EmptyState title="Aucun mouvement" description="Ce portefeuille n'a encore enregistré aucune opération visible." />
          ) : (
            <>
              <TransactionTable transactions={history.data.results} showClient={false} />
              <Pagination className="mt-4" page={page} pageSize={10} count={history.data.count} onPageChange={setPage} disabled={history.isFetching} />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
