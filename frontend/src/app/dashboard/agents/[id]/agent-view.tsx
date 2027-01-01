"use client";

import { useState } from "react";
import Link from "next/link";
import { KeyRound, Pencil } from "lucide-react";

import { EditAgentForm } from "@/components/agents/agent-form";
import { ResetPasswordDialog } from "@/components/agents/reset-password-dialog";
import { ToggleAgentDialog } from "@/components/agents/toggle-agent-dialog";
import { ActivityChart, hasActivity } from "@/components/dashboard/activity-chart";
import { TransactionTable } from "@/components/transactions/transaction-table";
import { RoleBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataList } from "@/components/ui/data-list";
import { Dialog } from "@/components/ui/overlay";
import { PageHeader, Panel, textLink } from "@/components/ui/page-header";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { useAgent, useAgentActivity, useTransactions, useUpdateAgent } from "@/hooks/queries";
import { formatDate, formatDateTime } from "@/lib/format";
import { formatAmount } from "@/lib/money";
import { formatCount } from "@/lib/plural";
import { useSession } from "@/providers/session-provider";

export function AgentView({ id }: { id: string }) {
  const me = useSession();
  const { notify } = useToast();
  const agent = useAgent(id);
  const activity = useAgentActivity(id);
  const recent = useTransactions({ performed_by: id, page: 1, page_size: 8 });
  const update = useUpdateAgent(id);
  const [editing, setEditing] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [resetting, setResetting] = useState(false);
  const root = { label: "Agents", href: "/dashboard/agents" };

  if (agent.isPending)
    return (
      <div role="status" aria-label="Chargement de la fiche">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="mt-6 h-72 w-full" />
      </div>
    );
  if (agent.isError)
    return (
      <>
        <PageHeader title="Fiche agent" crumbs={[root, { label: "Fiche" }]} />
        <ErrorState error={agent.error} onRetry={() => agent.refetch()} />
      </>
    );

  const a = agent.data;
  return (
    <>
      <PageHeader
        crumbs={[root, { label: a.full_name }]}
        title={a.full_name}
        description={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {a.email} <RoleBadge role={a.role} /> <StatusBadge active={a.is_active} />
          </span>
        }
        actions={
          <>
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil className="size-4" aria-hidden /> Modifier
            </Button>
            {a.id !== me.id && (
              <Button variant="outline" onClick={() => setResetting(true)}>
                <KeyRound className="size-4" aria-hidden /> Nouveau mot de passe
              </Button>
            )}
            {a.id !== me.id && (
              <Button variant={a.is_active ? "outline" : "primary"} className={a.is_active ? "text-danger" : ""} onClick={() => setToggling(true)}>
                {a.is_active ? "Désactiver" : "Réactiver"}
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="flex min-w-0 flex-col gap-10">
          <Panel title="Dépôts et retraits, 14 derniers jours" bodyClassName="pt-4">
            {activity.isPending ? (
              <Skeleton className="h-[260px] w-full" />
            ) : activity.isError ? (
              <ErrorState compact error={activity.error} onRetry={() => activity.refetch()} />
            ) : hasActivity(activity.data.daily_activity) ? (
              <ActivityChart data={activity.data.daily_activity} />
            ) : (
              <EmptyState className="py-2" title="Aucun dépôt ni retrait sur cette période" />
            )}
          </Panel>

          <Panel
            title="Dernières opérations"
            aside={
              <Link href={`/dashboard/transactions?agent=${a.id}`} className={textLink}>
                Toutes ses transactions
              </Link>
            }
          >
            {recent.isPending ? (
              <SkeletonRows rows={5} />
            ) : recent.isError ? (
              <ErrorState className="mt-4" compact error={recent.error} onRetry={() => recent.refetch()} />
            ) : recent.data.results.length === 0 ? (
              <EmptyState title="Aucune opération" description="Cette personne n'a encore enregistré aucune opération." />
            ) : (
              <TransactionTable rows={recent.data.results} showAgent={false} />
            )}
          </Panel>
        </div>

        <div className="grid content-start gap-10 md:max-xl:grid-cols-2">
          <Panel title="Activité">
            {activity.data ? (
              <DataList
                className="tabular"
                items={[
                  { label: "Opérations du jour", value: formatCount(activity.data.today_transactions) },
                  { label: "Déposé ce jour", value: formatAmount(activity.data.today_deposits) },
                  { label: "Retiré ce jour", value: formatAmount(activity.data.today_withdrawals) },
                  { label: "Transféré ce jour", value: formatAmount(activity.data.today_transfers) },
                  { label: "Opérations au total", value: formatCount(activity.data.transactions_count) },
                  { label: "Dépôts cumulés", value: formatAmount(activity.data.deposits_total) },
                  { label: "Retraits cumulés", value: formatAmount(activity.data.withdrawals_total) },
                  { label: "Transferts cumulés", value: formatAmount(activity.data.transfers_total) },
                  { label: "Clients enregistrés", value: formatCount(activity.data.clients_created) },
                  { label: "Dernière opération", value: activity.data.last_transaction_at ? formatDateTime(activity.data.last_transaction_at) : "Aucune" },
                ]}
              />
            ) : activity.isError ? (
              <p className="py-3 text-ink-soft">Activité indisponible.</p>
            ) : (
              <SkeletonRows rows={5} />
            )}
          </Panel>
          <Panel title="Compte">
            <DataList
              items={[
                { label: "Création", value: formatDate(a.created_at) },
                { label: "Dernière connexion", value: a.last_login ? formatDateTime(a.last_login) : "Jamais" },
                { label: "Identifiant", value: a.id, mono: true },
              ]}
            />
          </Panel>
        </div>
      </div>

      <Dialog open={editing} onClose={() => setEditing(false)} title={`Modifier ${a.full_name}`}>
        <EditAgentForm
          agent={a}
          onCancel={() => setEditing(false)}
          onSubmit={async (values) => {
            await update.mutateAsync(values);
            notify({ tone: "success", title: "Modifications enregistrées" });
            setEditing(false);
          }}
        />
      </Dialog>
      <ResetPasswordDialog agent={a} open={resetting} onClose={() => setResetting(false)} />
      <ToggleAgentDialog agent={a} open={toggling} onClose={() => setToggling(false)} />
    </>
  );
}
