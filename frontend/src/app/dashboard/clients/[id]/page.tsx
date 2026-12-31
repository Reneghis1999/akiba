"use client";

import { use, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, FileText, Pencil } from "lucide-react";

import { AgentLabel } from "@/components/transactions/agent-label";
import { TransactionTable } from "@/components/transactions/transaction-table";
import { InactiveClientNotice } from "@/components/transactions/operation-flow";
import { Figure } from "@/components/ui/amount";
import { StatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { DataList } from "@/components/ui/data-list";
import { PageHeader, Panel } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Segmented } from "@/components/ui/segmented";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useClient, useTransactions } from "@/hooks/queries";
import { DOCUMENT_LABEL, formatDate, formatDateTime, formatPhone, formatPlainDate, GENDER_LABEL } from "@/lib/format";
import type { TransactionType } from "@/types/api";

const PAGE_SIZE = 10;

function History({ clientId }: { clientId: string }) {
  const [page, setPage] = useState(1);
  const [type, setType] = useState<"ALL" | TransactionType>("ALL");
  const history = useTransactions({ client: clientId, page, page_size: PAGE_SIZE, type: type === "ALL" ? undefined : type });

  return (
    <Panel
      title="Historique"
      bodyClassName="p-0"
      aside={
        <Segmented
          className="h-9"
          label="Type d'opération"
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
      }
    >
      {history.isPending ? (
        <SkeletonRows rows={6} />
      ) : history.isError ? (
        <ErrorState className="m-4" error={history.error} onRetry={() => history.refetch()} />
      ) : history.data.results.length === 0 ? (
        <EmptyState title={type === "ALL" ? "Aucune opération" : type === "DEPOSIT" ? "Aucun dépôt" : "Aucun retrait"} description="Les opérations de ce client s'afficheront ici." />
      ) : (
        <>
          <TransactionTable rows={history.data.results} showClient={false} dimmed={history.isPlaceholderData} />
          <Pagination page={page} pageSize={PAGE_SIZE} count={history.data.count} onPageChange={setPage} disabled={history.isPlaceholderData} />
        </>
      )}
    </Panel>
  );
}

export default function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const client = useClient(id);

  if (client.isPending)
    return (
      <div role="status" aria-label="Chargement de la fiche">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="mt-6 h-32 w-full" />
        <Skeleton className="mt-6 h-80 w-full" />
      </div>
    );
  if (client.isError)
    return (
      <>
        <PageHeader title="Fiche client" crumbs={[{ label: "Clients", href: "/dashboard/clients" }, { label: "Fiche" }]} />
        <ErrorState error={client.error} onRetry={() => client.refetch()} />
      </>
    );

  const c = client.data;
  const operation = (type: TransactionType) => `/dashboard/transactions/new?type=${type}&client=${c.id}`;

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Clients", href: "/dashboard/clients" }, { label: c.full_name }]}
        title={c.full_name}
        description={
          <span className="tabular flex flex-wrap items-center gap-x-4 gap-y-1">
            {formatPhone(c.phone_number)} <StatusBadge active={c.is_active} />
          </span>
        }
        actions={
          <>
            <ButtonLink href={`/dashboard/clients/${c.id}/edit`} variant="outline">
              <Pencil className="size-4" aria-hidden /> Modifier
            </ButtonLink>
            <ButtonLink href={`/dashboard/clients/${c.id}/statement`} variant="outline">
              <FileText className="size-4" aria-hidden /> Relevé
            </ButtonLink>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-6">
          <section aria-label="Wallet" className="flex flex-wrap items-end justify-between gap-5 rounded-panel border border-line-strong bg-paper px-4 py-4 md:px-6 md:py-5">
            <div>
              <h2 className="text-[13px] text-ink-soft">Solde du wallet</h2>
              <Figure value={c.wallet.balance} className="text-[36px] leading-tight md:text-[44px]" />
              <p className="text-[13px] text-ink-soft">Mis à jour le {formatDateTime(c.wallet.updated_at)}</p>
            </div>
            {c.is_active ? (
              <div className="flex gap-2 max-sm:w-full">
                <ButtonLink href={operation("WITHDRAWAL")} variant="withdrawal" size="lg" className="max-sm:flex-1">
                  <ArrowUpRight className="size-5" aria-hidden /> Retrait
                </ButtonLink>
                <ButtonLink href={operation("DEPOSIT")} size="lg" className="max-sm:flex-1">
                  <ArrowDownLeft className="size-5" aria-hidden /> Dépôt
                </ButtonLink>
              </div>
            ) : (
              <div className="max-w-md">
                <InactiveClientNotice />
              </div>
            )}
          </section>
          <History clientId={c.id} />
        </div>

        <div className="grid content-start gap-6 md:max-xl:grid-cols-2">
          <Panel title="Identité" bodyClassName="px-4 py-1">
            <DataList
              items={[
                { label: "Genre", value: GENDER_LABEL[c.gender] },
                { label: "Né(e) le", value: formatPlainDate(c.birth_date) },
                { label: "Pièce", value: DOCUMENT_LABEL[c.identity_document_type] },
                { label: "Numéro", value: c.identity_document_number, mono: true },
                { label: "Email", value: c.email ?? "Non renseigné" },
                { label: "Adresse", value: c.address },
              ]}
            />
          </Panel>
          <Panel title="Dossier" bodyClassName="px-4 py-1">
            <DataList
              items={[
                { label: "Inscription", value: formatDate(c.created_at) },
                { label: "Enregistré par", value: <AgentLabel agent={c.created_by} /> },
                { label: "Wallet", value: c.wallet.id, mono: true },
              ]}
            />
          </Panel>
        </div>
      </div>
    </>
  );
}
