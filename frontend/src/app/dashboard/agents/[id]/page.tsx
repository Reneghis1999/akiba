"use client";

import { use, useState } from "react";
import { Power } from "lucide-react";

import { ToggleAgentDialog } from "@/components/agents/toggle-agent-dialog";
import { ActivityChart, hasActivity } from "@/components/dashboard/activity-chart";
import { RoleGate } from "@/components/layout/role-gate";
import { TransactionTable } from "@/components/transactions/transaction-table";
import { Amount } from "@/components/ui/amount";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { DataList } from "@/components/ui/data-list";
import { PageHeader, SectionTitle } from "@/components/ui/page-header";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useAgent, useAgentActivity, useTransactions } from "@/hooks/queries";
import { formatDate, formatDateTime, ROLE_LABEL } from "@/lib/format";
import { useSession } from "@/providers/session-provider";

const plural = (n: number, word: string) => `${n.toLocaleString("fr-FR")} ${word}${n > 1 ? "s" : ""}`;

function Figure({ label, children, note }: { label: string; children: React.ReactNode; note?: React.ReactNode }) {
  return (
    <div className="border-t border-line pt-3">
      <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-muted">{label}</p>
      <div className="mt-1.5 font-display text-[26px] font-semibold leading-none text-ink tabular-nums">{children}</div>
      {note && <p className="mt-1.5 text-[12.5px] text-ink-muted">{note}</p>}
    </div>
  );
}

function AgentDetail({ id }: { id: string }) {
  const me = useSession();
  const agent = useAgent(id);
  const activity = useAgentActivity(id);
  const recent = useTransactions({ performed_by: id, page: 1 });
  const [toggle, setToggle] = useState(false);

  if (agent.isPending) return <SkeletonRows rows={6} />;
  if (agent.isError) return <ErrorState error={agent.error} onRetry={() => agent.refetch()} />;
  const a = agent.data;
  const crumbs = [{ label: "Agents", href: "/dashboard/agents" }, { label: a.full_name }];

  return (
    <div>
      <PageHeader
        crumbs={crumbs}
        title={a.full_name}
        description={<span className="flex flex-wrap items-center gap-2">{a.email}<Badge tone={a.role === "ADMIN" ? "graphite" : "neutral"}>{ROLE_LABEL[a.role]}</Badge><StatusBadge active={a.is_active} /></span>}
        actions={
          a.id !== me.id && (
            <Button variant={a.is_active ? "danger" : "primary"} onClick={() => setToggle(true)}>
              <Power className="size-4" aria-hidden />
              {a.is_active ? "Désactiver" : "Réactiver"}
            </Button>
          )
        }
      />

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="min-w-0 space-y-10">
          <section aria-labelledby="activity-title">
            <SectionTitle><span id="activity-title">Activité</span></SectionTitle>
            {activity.isPending ? (
              <div className="grid gap-5 sm:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16" />)}</div>
            ) : activity.isError ? (
              <ErrorState compact error={activity.error} onRetry={() => activity.refetch()} />
            ) : (
              <>
                <div className="grid gap-x-8 gap-y-5 sm:grid-cols-3">
                  <Figure label="Opérations" note={`${plural(activity.data.deposits_count, "dépôt")} · ${plural(activity.data.withdrawals_count, "retrait")}`}>{activity.data.transactions_count}</Figure>
                  <Figure label="Total déposé"><Amount value={activity.data.deposits_total} /></Figure>
                  <Figure label="Total retiré"><Amount value={activity.data.withdrawals_total} /></Figure>
                  <Figure label="Clients enregistrés">{activity.data.clients_created}</Figure>
                  <Figure label="Aujourd'hui" note={<>Dépôts <Amount value={activity.data.today_deposits} /> · Retraits <Amount value={activity.data.today_withdrawals} /></>}>{activity.data.today_transactions}</Figure>
                  <Figure label="Dernière opération">
                    <span className="text-[17px]">{activity.data.last_transaction_at ? formatDateTime(activity.data.last_transaction_at) : "Aucune"}</span>
                  </Figure>
                </div>
                {hasActivity(activity.data.daily_activity) && (
                  <div className="mt-8">
                    <p className="mb-3 text-[13px] font-medium text-ink">Volumes quotidiens</p>
                    <ActivityChart data={activity.data.daily_activity} />
                  </div>
                )}
              </>
            )}
          </section>

          <section aria-labelledby="ops-title">
            <SectionTitle aside={<ButtonLink href={`/dashboard/transactions?agent=${a.id}`} variant="ghost" size="sm">Tout l&apos;historique</ButtonLink>}>
              <span id="ops-title">Dernières opérations</span>
            </SectionTitle>
            {recent.isPending ? (
              <SkeletonRows rows={5} />
            ) : recent.isError ? (
              <ErrorState compact error={recent.error} onRetry={() => recent.refetch()} />
            ) : recent.data.results.length === 0 ? (
              <EmptyState title="Aucune opération" description="Ce compte n'a encore enregistré aucun dépôt ni retrait." />
            ) : (
              <TransactionTable transactions={recent.data.results} compact />
            )}
          </section>
        </div>

        <aside className="lg:border-l lg:border-line lg:pl-8">
          <SectionTitle>Compte</SectionTitle>
          <DataList
            items={[
              { label: "Identifiant", value: a.id, mono: true },
              { label: "Créé le", value: formatDate(a.created_at) },
              { label: "Dernière connexion", value: a.last_login ? formatDateTime(a.last_login) : "Jamais" },
              { label: "Mis à jour", value: formatDateTime(a.updated_at) },
            ]}
          />
          <p className="mt-6 text-[13px] leading-relaxed text-ink-muted">
            Les comptes ne sont jamais supprimés : l&apos;historique des opérations doit rester attribuable.
          </p>
        </aside>
      </div>

      {toggle && <ToggleAgentDialog agent={a} onClose={() => setToggle(false)} />}
    </div>
  );
}

export default function AgentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <RoleGate roles={["ADMIN"]}>
      <AgentDetail id={id} />
    </RoleGate>
  );
}
