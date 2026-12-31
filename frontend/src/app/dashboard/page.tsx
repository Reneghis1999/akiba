"use client";

import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, UserPlus } from "lucide-react";

import { ActivityChart, hasActivity } from "@/components/dashboard/activity-chart";
import { TransactionTable } from "@/components/transactions/transaction-table";
import { ButtonLink } from "@/components/ui/button";
import { DataList } from "@/components/ui/data-list";
import { Equation } from "@/components/ui/equation";
import { PageHeader, Panel, textLink } from "@/components/ui/page-header";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useDashboard } from "@/hooks/queries";
import { formatDate, formatDateLong, formatTime } from "@/lib/format";
import { formatAmount } from "@/lib/money";
import { formatCount, plural } from "@/lib/plural";
import { useSession } from "@/providers/session-provider";
import type { DashboardData } from "@/types/api";

function capitalise(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The day as the cashier's check: what was there this morning, what came in, what went out, what is there now. */
function DayEquation({ data }: { data: DashboardData }) {
  const mine = data.scope === "agent";
  return (
    <section aria-label="Position du jour" className="on-royal rounded-panel bg-royal px-4 py-5 text-paper md:px-6 md:py-6">
      <Equation
        inverse
        size="lg"
        terms={[
          { label: "Ouverture du jour", value: data.today_opening_balance, note: mine ? "Vos clients" : "Tous les wallets" },
          { label: "Dépôts", value: data.today_deposits, sign: "+", tone: "deposit", note: plural(data.today_deposits_count, "opération") },
          { label: "Retraits", value: data.today_withdrawals, sign: "−", tone: "withdrawal", note: plural(data.today_withdrawals_count, "opération") },
          { label: mine ? "Solde de vos clients" : "Solde total", value: data.total_balance, note: `Mis à jour à ${formatTime(data.generated_at)}` },
        ]}
      />
    </section>
  );
}

export default function DashboardPage() {
  const user = useSession();
  const { data, isPending, isError, error, refetch } = useDashboard();
  const isAdmin = user.role === "ADMIN";

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Vue d'ensemble" }]}
        title={`Bonjour ${user.first_name}`}
        description={capitalise(formatDateLong(new Date()))}
        actions={
          <>
            <ButtonLink href="/dashboard/clients/new" variant="outline" className="max-sm:order-last max-sm:basis-full">
              <UserPlus className="size-4" aria-hidden /> Nouveau client
            </ButtonLink>
            <ButtonLink href="/dashboard/transactions/new?type=WITHDRAWAL" variant="withdrawal">
              <ArrowUpRight className="size-4" aria-hidden /> Retrait
            </ButtonLink>
            <ButtonLink href="/dashboard/transactions/new?type=DEPOSIT">
              <ArrowDownLeft className="size-4" aria-hidden /> Dépôt
            </ButtonLink>
          </>
        }
      />

      {isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : isPending ? (
        <div role="status" aria-label="Chargement de la vue d'ensemble">
          <Skeleton className="h-[130px] w-full" />
          <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_340px]">
            <Panel title="Dernières opérations" bodyClassName="p-0">
              <SkeletonRows rows={8} />
            </Panel>
            <Panel title="Registre" bodyClassName="p-0">
              <SkeletonRows rows={5} />
            </Panel>
          </div>
        </div>
      ) : (
        <>
          <DayEquation data={data} />

          <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_340px]">
            <div className="flex min-w-0 flex-col gap-6">
              <Panel
                title="Dernières opérations"
                aside={
                  <Link href="/dashboard/transactions" className={textLink}>
                    Toutes les transactions
                  </Link>
                }
                bodyClassName="p-0"
              >
                {data.recent_transactions.length === 0 ? (
                  <EmptyState title="Aucune opération enregistrée" description="Les dépôts et les retraits apparaîtront ici dès le premier passage au guichet." />
                ) : (
                  <TransactionTable rows={data.recent_transactions} showReference={false} showAgent={isAdmin} />
                )}
              </Panel>

              <Panel title="Dépôts et retraits, 14 derniers jours">
                {hasActivity(data.daily_activity) ? <ActivityChart data={data.daily_activity} /> : <EmptyState className="px-0 py-4" title="Aucun mouvement sur cette période" />}
              </Panel>
            </div>

            <div className="grid content-start gap-6 md:max-xl:grid-cols-2">
              <Panel title="Registre" bodyClassName="px-4 py-1">
                <DataList
                  className="tabular"
                  items={[
                    { label: isAdmin ? "Clients" : "Vos clients", value: formatCount(data.total_clients) },
                    { label: "Clients actifs", value: formatCount(data.active_clients) },
                    { label: "Wallets ouverts", value: formatCount(data.total_wallets) },
                    { label: "Opérations", value: formatCount(data.total_transactions) },
                    { label: "Dépôts cumulés", value: formatAmount(data.total_deposits) },
                    { label: "Retraits cumulés", value: formatAmount(data.total_withdrawals) },
                  ]}
                />
              </Panel>

              <Panel
                title="Derniers clients"
                aside={
                  <Link href="/dashboard/clients" className={textLink}>
                    Tous
                  </Link>
                }
                bodyClassName="p-0"
              >
                {data.recent_clients.length === 0 ? (
                  <EmptyState title="Aucun client" description="Créez une première fiche : son wallet s'ouvre automatiquement." />
                ) : (
                  <ul className="divide-y divide-line">
                    {data.recent_clients.map((c) => (
                      <li key={c.id}>
                        <Link href={`/dashboard/clients/${c.id}`} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2 hover:bg-canvas">
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{c.full_name}</span>
                            <span className="block text-[13px] text-ink-soft">Inscrit le {formatDate(c.created_at)}</span>
                          </span>
                          <span className="tabular text-[13px] whitespace-nowrap">{formatAmount(c.wallet.balance)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
          </div>
        </>
      )}
    </>
  );
}
