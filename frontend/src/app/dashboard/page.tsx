"use client";

import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, RefreshCw, UserPlus } from "lucide-react";

import { ActivityChart, hasActivity } from "@/components/dashboard/activity-chart";
import { TransactionTable } from "@/components/transactions/transaction-table";
import { StatusBadge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/ui/page-header";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useDashboard } from "@/hooks/queries";
import { cn } from "@/lib/cn";
import { formatPlainDate, formatTime, fullName, initials, relativeDay } from "@/lib/format";
import { formatAmount } from "@/lib/money";
import { useSession } from "@/providers/session-provider";

const fr = (n: number) => n.toLocaleString("fr-FR");

function Stat({ label, value, note, emphasis }: { label: string; value?: React.ReactNode; note?: React.ReactNode; emphasis?: boolean }) {
  return (
    <div className={cn("rounded-[var(--radius-md)] border px-4 py-3.5", emphasis ? "border-night bg-night text-paper" : "border-line bg-paper")}>
      <p className={cn("text-[12px] font-medium", emphasis ? "text-night-muted" : "text-ink-muted")}>{label}</p>
      <div className="mt-1 min-h-8 text-[22px] leading-8 font-semibold tabular">
        {value === undefined ? <Skeleton className={cn("mt-1 h-6 w-28", emphasis && "bg-white/10")} /> : value}
      </div>
      {note && <p className={cn("mt-0.5 text-[12px] tabular", emphasis ? "text-night-muted" : "text-ink-muted")}>{note}</p>}
    </div>
  );
}

export default function DashboardPage() {
  const user = useSession();
  const dashboard = useDashboard();
  const data = dashboard.data;

  return (
    <div>
      <PageHeader
        title="Vue d'ensemble"
        description={
          data
            ? `${data.scope === "global" ? "Toutes les agences et tous les agents" : "Vos clients"} · journée du ${formatPlainDate(data.business_date)} (heure de Lomé)`
            : user.role === "ADMIN" ? "Toutes les agences et tous les agents" : "Vos clients"
        }
        actions={
          <>
            <button
              onClick={() => dashboard.refetch()}
              disabled={dashboard.isFetching}
              className={buttonClass("ghost", "sm")}
              title={dashboard.dataUpdatedAt > 0 ? `Données lues à ${formatTime(new Date(dashboard.dataUpdatedAt).toISOString())}` : undefined}
            >
              <RefreshCw className={cn("size-3.5", dashboard.isFetching && "animate-spin")} aria-hidden /> Actualiser
            </button>
            <Link href="/dashboard/clients/new" className={buttonClass("outline", "sm")}><UserPlus className="size-4" aria-hidden />Client</Link>
            <Link href="/dashboard/transactions/new?type=WITHDRAWAL" className={buttonClass("outline", "sm")}><ArrowUpRight className="size-4" aria-hidden />Retrait</Link>
            <Link href="/dashboard/transactions/new?type=DEPOSIT" className={buttonClass("primary", "sm")}><ArrowDownLeft className="size-4" aria-hidden />Dépôt</Link>
          </>
        }
      />

      {dashboard.isError && !data ? (
        <ErrorState error={dashboard.error} onRetry={() => dashboard.refetch()} />
      ) : (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <Stat emphasis label="Solde total des wallets" value={data && formatAmount(data.total_balance)} note={data && `${fr(data.total_wallets)} wallets`} />
            <Stat label="Clients" value={data && fr(data.total_clients)} note={data && `${fr(data.active_clients)} actifs`} />
            <Stat label="Opérations (total)" value={data && fr(data.total_transactions)} note={data && `${fr(data.today_transactions)} aujourd'hui`} />
            <Stat label="Dépôts du jour" value={data && formatAmount(data.today_deposits)} note={data && `${fr(data.today_deposits_count)} opération${data.today_deposits_count > 1 ? "s" : ""}`} />
            <Stat label="Retraits du jour" value={data && formatAmount(data.today_withdrawals)} note={data && `${fr(data.today_withdrawals_count)} opération${data.today_withdrawals_count > 1 ? "s" : ""}`} />
          </div>

          {data && hasActivity(data.daily_activity) && (
            <Panel title="Volumes quotidiens" aside="14 derniers jours">
              <ActivityChart data={data.daily_activity} />
            </Panel>
          )}

          <div className="grid gap-5 xl:grid-cols-12">
            <Panel
              className="xl:col-span-8"
              title="Dernières opérations"
              aside={<Link href="/dashboard/transactions" className="font-medium text-graphite hover:underline">Voir l&apos;historique</Link>}
              bodyClassName="px-4 pt-1 pb-2"
            >
              {!data ? (
                <SkeletonRows rows={5} />
              ) : data.recent_transactions.length === 0 ? (
                <EmptyState title="Aucune opération" description="Les dépôts et retraits apparaîtront ici dès leur validation." />
              ) : (
                <TransactionTable transactions={data.recent_transactions} compact />
              )}
            </Panel>

            <Panel
              className="xl:col-span-4"
              title="Derniers clients"
              aside={<Link href="/dashboard/clients" className="font-medium text-graphite hover:underline">Tous les clients</Link>}
              bodyClassName="px-2 py-1"
            >
              {!data ? (
                <SkeletonRows rows={5} />
              ) : data.recent_clients.length === 0 ? (
                <EmptyState title="Aucun client" description="Le wallet est ouvert automatiquement à la création." />
              ) : (
                <ul className="divide-y divide-line">
                  {data.recent_clients.map((c) => (
                    <li key={c.id}>
                      <Link href={`/dashboard/clients/${c.id}`} className="flex items-center gap-3 rounded px-2 py-2.5 hover:bg-canvas">
                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-mist text-[11.5px] font-semibold text-night">{initials(c)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13.5px] font-medium text-ink">{fullName(c)}</span>
                          <span className="block truncate text-[12px] text-ink-muted tabular">{c.phone_number} · {relativeDay(c.created_at)}</span>
                        </span>
                        {!c.is_active && <StatusBadge active={false} />}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
