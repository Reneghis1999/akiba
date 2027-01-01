"use client";

import Link from "next/link";
import { ArrowDownLeft, ArrowRightLeft, ArrowUpRight, UserPlus } from "lucide-react";

import { ActivityChart, hasActivity } from "@/components/dashboard/activity-chart";
import { TransactionTable } from "@/components/transactions/transaction-table";
import { ButtonLink } from "@/components/ui/button";
import { DataList } from "@/components/ui/data-list";
import { Equation, type Term } from "@/components/ui/equation";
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
  const net = data.today_net_transfers;
  const lost = net.startsWith("-");
  // Only an agent's own total can move with transfers, when the other client belongs to a colleague.
  const transfers: Term[] =
    Number(net) === 0 ? [] : [{ label: "Transferts", value: net.replace("-", ""), sign: lost ? "−" : "+", tone: lost ? "withdrawal" : "deposit", note: lost ? "Vers d'autres agents" : "Venus d'autres agents" }];
  return (
    <section aria-label="Position du jour" className="border-y-2 border-ink">
      <Equation
        size="lg"
        terms={[
          { label: "Ouverture du jour", value: data.today_opening_balance, note: mine ? "Vos clients" : "Tous les wallets" },
          { label: "Dépôts", value: data.today_deposits, sign: "+", tone: "deposit", note: plural(data.today_deposits_count, "opération") },
          { label: "Retraits", value: data.today_withdrawals, sign: "−", tone: "withdrawal", note: plural(data.today_withdrawals_count, "opération") },
          ...transfers,
          { label: mine ? "Solde de vos clients" : "Solde total", value: data.total_balance, note: `Mis à jour à ${formatTime(data.generated_at)}` },
        ]}
      />
    </section>
  );
}

const COLUMNS = "mt-10 grid gap-x-10 gap-y-10 xl:grid-cols-[minmax(0,1fr)_280px]";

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
            <ButtonLink href="/dashboard/clients/new" variant="outline" className="max-sm:order-last max-sm:flex-1">
              <UserPlus className="size-4" aria-hidden /> Nouveau client
            </ButtonLink>
            <ButtonLink href="/dashboard/transactions/new?type=TRANSFER" variant="transfer" className="max-sm:order-last max-sm:flex-1">
              <ArrowRightLeft className="size-4" aria-hidden /> Transfert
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
          <Skeleton className="h-[136px] w-full" />
          <div className={COLUMNS}>
            <Panel title="Dernières opérations">
              <SkeletonRows rows={8} />
            </Panel>
            <Panel title="Registre">
              <SkeletonRows rows={5} />
            </Panel>
          </div>
        </div>
      ) : (
        <>
          <DayEquation data={data} />

          <div className={COLUMNS}>
            <div className="flex min-w-0 flex-col gap-10">
              <Panel
                title="Dernières opérations"
                aside={
                  <Link href="/dashboard/transactions" className={textLink}>
                    Toutes les transactions
                  </Link>
                }
               
              >
                {data.recent_transactions.length === 0 ? (
                  <EmptyState title="Aucune opération enregistrée" description="Les dépôts, les retraits et les transferts apparaîtront ici dès le premier passage au guichet." />
                ) : (
                  <TransactionTable rows={data.recent_transactions} showReference={false} showAgent={isAdmin} />
                )}
              </Panel>

              <Panel title="Dépôts et retraits, 14 derniers jours" bodyClassName="pt-4">
                {hasActivity(data.daily_activity) ? <ActivityChart data={data.daily_activity} /> : <EmptyState className="py-2" title="Aucun dépôt ni retrait sur cette période" />}
              </Panel>
            </div>

            <div className="grid content-start gap-10 md:max-xl:grid-cols-2">
              <Panel title="Registre">
                <DataList
                  className="tabular"
                  items={[
                    { label: isAdmin ? "Clients" : "Vos clients", value: formatCount(data.total_clients) },
                    { label: "Clients actifs", value: formatCount(data.active_clients) },
                    { label: "Wallets ouverts", value: formatCount(data.total_wallets) },
                    { label: "Opérations", value: formatCount(data.total_transactions) },
                    { label: "Dépôts cumulés", value: formatAmount(data.total_deposits) },
                    { label: "Retraits cumulés", value: formatAmount(data.total_withdrawals) },
                    { label: "Transferts cumulés", value: formatAmount(data.total_transfers) },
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
               
              >
                {data.recent_clients.length === 0 ? (
                  <EmptyState title="Aucun client" description="Créez une première fiche : son wallet s'ouvre automatiquement." />
                ) : (
                  <ul className="divide-y divide-line">
                    {data.recent_clients.map((c) => (
                      <li key={c.id}>
                        <Link href={`/dashboard/clients/${c.id}`} className="group flex min-h-13 items-center justify-between gap-3 py-2">
                          <span className="min-w-0">
                            <span className="block truncate font-medium underline-offset-4 group-hover:underline">{c.full_name}</span>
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
