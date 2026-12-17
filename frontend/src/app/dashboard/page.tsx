"use client";

import Link from "next/link";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Command, RefreshCw, UserPlus } from "lucide-react";

import { ActivityChart, hasActivity } from "@/components/dashboard/activity-chart";
import { Amount } from "@/components/ui/amount";
import { StatusBadge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { SectionTitle } from "@/components/ui/page-header";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { TransactionTable } from "@/components/transactions/transaction-table";
import { useDashboard } from "@/hooks/queries";
import { cn } from "@/lib/cn";
import { formatDateLong, formatPlainDate, formatTime, fullName, initials, relativeDay } from "@/lib/format";
import { formatAmount, toCents } from "@/lib/money";
import { useSession } from "@/providers/session-provider";
import type { DashboardData } from "@/types/api";

function greeting() {
  const h = Number(new Intl.DateTimeFormat("fr-FR", { hour: "numeric", hour12: false, timeZone: "Africa/Lome" }).format(new Date()));
  return h < 12 ? "Bonjour" : h < 18 ? "Bon après-midi" : "Bonsoir";
}

const quickActions = [
  { href: "/dashboard/transactions/new?type=DEPOSIT", label: "Dépôt", icon: ArrowDownLeft, primary: true },
  { href: "/dashboard/transactions/new?type=WITHDRAWAL", label: "Retrait", icon: ArrowUpRight },
  { href: "/dashboard/clients/new", label: "Nouveau client", icon: UserPlus },
  { href: "/dashboard/express", label: "Express", icon: Command },
];

export default function DashboardPage() {
  const user = useSession();
  const dashboard = useDashboard();
  const data = dashboard.data;

  return (
    <div>
      {/* Masthead */}
      <div className="flex flex-col gap-5 border-b border-line pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
            <span className="first-letter:uppercase inline-block">{formatDateLong(new Date())}</span>
            <span className="mx-2 text-line-strong" aria-hidden>/</span>
            {user.role === "ADMIN" ? "Vue globale" : "Votre portefeuille clients"}
          </p>
          <h1 className="mt-2 text-[30px] leading-[1.05] font-semibold text-night md:text-[40px]">
            {greeting()}, {user.first_name || "bienvenue"}<span className="text-emerald">.</span>
          </h1>
        </div>
        <nav aria-label="Actions rapides" className="flex flex-wrap gap-2">
          {quickActions.map(({ href, label, icon: Icon, primary }) => (
            <Link key={href} href={href} className={buttonClass(primary ? "primary" : "outline", "md")}>
              <Icon className="size-4" aria-hidden /> {label}
            </Link>
          ))}
        </nav>
      </div>

      {dashboard.isError && !data ? (
        <ErrorState className="mt-8" error={dashboard.error} onRetry={() => dashboard.refetch()} />
      ) : (
        <>
          <div className="mt-8 grid gap-6 lg:grid-cols-12">
            <BalancePanel data={data} className="lg:col-span-7" />
            <TodayPanel data={data} className="lg:col-span-5" />
          </div>

          <div className="mt-3 flex items-center justify-end gap-3 text-[12px] text-ink-muted">
            {dashboard.dataUpdatedAt > 0 && <span>Données lues à {formatTime(new Date(dashboard.dataUpdatedAt).toISOString())}</span>}
            <button
              onClick={() => dashboard.refetch()}
              disabled={dashboard.isFetching}
              className="inline-flex items-center gap-1.5 rounded px-1.5 py-1 font-medium text-graphite hover:bg-mist/60 disabled:opacity-60"
            >
              <RefreshCw className={cn("size-3.5", dashboard.isFetching && "animate-spin")} aria-hidden />
              Actualiser
            </button>
          </div>

          {data && hasActivity(data.daily_activity) && (
            <section className="mt-10" aria-labelledby="activity-14d">
              <SectionTitle>
                <span id="activity-14d">Volumes quotidiens</span>
              </SectionTitle>
              <ActivityChart data={data.daily_activity} />
            </section>
          )}

          <div className="mt-10 grid gap-10 lg:grid-cols-12">
            <section className="lg:col-span-8" aria-labelledby="recent-tx">
              <SectionTitle aside={<Link href="/dashboard/transactions" className="inline-flex items-center gap-1 font-medium text-graphite hover:underline">Tout l&apos;historique <ArrowRight className="size-3.5" aria-hidden /></Link>}>
                <span id="recent-tx">Transactions récentes</span>
              </SectionTitle>
              {!data ? (
                <SkeletonRows rows={5} />
              ) : data.recent_transactions.length === 0 ? (
                <EmptyState
                  title="Aucune opération enregistrée"
                  description="Les dépôts et retraits apparaîtront ici dès leur validation par le serveur."
                  action={<Link href="/dashboard/transactions/new" className={buttonClass("primary", "sm")}>Saisir une opération</Link>}
                />
              ) : (
                <TransactionTable transactions={data.recent_transactions} compact />
              )}
            </section>

            <section className="lg:col-span-4" aria-labelledby="recent-clients">
              <SectionTitle aside={<Link href="/dashboard/clients" className="inline-flex items-center gap-1 font-medium text-graphite hover:underline">Clients <ArrowRight className="size-3.5" aria-hidden /></Link>}>
                <span id="recent-clients">Clients récents</span>
              </SectionTitle>
              {!data ? (
                <SkeletonRows rows={5} />
              ) : data.recent_clients.length === 0 ? (
                <EmptyState
                  title="Aucun client"
                  description="Créez un premier client : son wallet sera ouvert automatiquement à 0 FCFA."
                  action={<Link href="/dashboard/clients/new" className={buttonClass("graphite", "sm")}>Créer un client</Link>}
                />
              ) : (
                <ul className="divide-y divide-line border-y border-line">
                  {data.recent_clients.map((c) => (
                    <li key={c.id}>
                      <Link href={`/dashboard/clients/${c.id}`} className="flex items-center gap-3 py-3 hover:bg-paper">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-mist font-display text-[12px] font-bold text-night">{initials(c)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] font-medium text-ink">{fullName(c)}</span>
                          <span className="block truncate text-[12px] text-ink-muted tabular">{c.phone_number} · {relativeDay(c.created_at)}</span>
                        </span>
                        {!c.is_active && <StatusBadge active={false} />}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {data && (
            <p className="mt-10 border-t border-line pt-4 text-[12px] text-ink-muted">
              {data.scope === "global"
                ? "Indicateurs calculés sur l'ensemble des clients et des agents."
                : "Indicateurs limités aux clients que vous avez enregistrés."}{" "}
              Journée comptable du {formatPlainDate(data.business_date)} (Africa/Lomé).
            </p>
          )}
        </>
      )}
    </div>
  );
}

function BalancePanel({ data, className }: { data?: DashboardData; className?: string }) {
  return (
    <section aria-label="Solde total" className={cn("relative overflow-hidden rounded-[10px] bg-night p-6 text-paper md:p-8", className)}>
      <div className="flex items-center justify-between">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-night-muted">Solde total des portefeuilles</p>
        <span className="size-2 rounded-full bg-emerald-bright" aria-hidden />
      </div>
      <div className="mt-6 min-h-[64px]">
        {data ? (
          <Amount value={data.total_balance} className="font-display text-[44px] leading-none font-bold tracking-[-0.04em] md:text-[62px]" currencyClassName="text-mist" />
        ) : (
          <Skeleton className="h-14 w-72 bg-white/10" />
        )}
      </div>
      <dl className="mt-10 grid grid-cols-3 border-t border-white/12">
        {[
          { label: "Clients", value: data?.total_clients, note: data ? `${data.active_clients.toLocaleString("fr-FR")} actifs` : undefined },
          { label: "Wallets", value: data?.total_wallets },
          { label: "Opérations", value: data?.total_transactions },
        ].map((k, i) => (
          <div key={k.label} className={cn("pt-4", i > 0 && "border-l border-white/12 pl-4 md:pl-5")}>
            <dt className="text-[12px] uppercase tracking-[0.14em] text-night-muted">{k.label}</dt>
            <dd className="mt-1 font-display text-[24px] font-semibold tabular md:text-[30px]">
              {k.value === undefined ? <Skeleton className="mt-2 h-7 w-16 bg-white/10" /> : k.value.toLocaleString("fr-FR")}
            </dd>
            {k.note && <dd className="mt-0.5 text-[12px] text-night-muted">{k.note}</dd>}
          </div>
        ))}
      </dl>
    </section>
  );
}

function TodayPanel({ data, className }: { data?: DashboardData; className?: string }) {
  const dep = data ? toCents(data.today_deposits) : 0n;
  const wit = data ? toCents(data.today_withdrawals) : 0n;
  const total = dep + wit;
  const depShare = total > 0n ? Number((dep * 1000n) / total) / 10 : 0;

  return (
    <section aria-labelledby="today" className={cn("flex flex-col rounded-[10px] border border-line bg-paper p-6 md:p-7", className)}>
      <div className="flex items-baseline justify-between">
        <h2 id="today" className="font-display text-[17px] font-semibold text-ink">Aujourd&apos;hui</h2>
        <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-muted">Flux du jour</span>
      </div>

      <dl className="mt-5 divide-y divide-line">
        <div className="flex items-baseline justify-between gap-4 py-3">
          <dt className="flex items-center gap-2 text-sm text-ink-muted"><span className="size-2 rounded-full bg-emerald" aria-hidden />Dépôts{data && <span className="tabular text-[12px]">({data.today_deposits_count})</span>}</dt>
          <dd className="font-display text-[24px] font-semibold text-ink tabular">{data ? formatAmount(data.today_deposits) : <Skeleton className="h-6 w-28" />}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 py-3">
          <dt className="flex items-center gap-2 text-sm text-ink-muted"><span className="size-2 rounded-full bg-graphite" aria-hidden />Retraits{data && <span className="tabular text-[12px]">({data.today_withdrawals_count})</span>}</dt>
          <dd className="font-display text-[24px] font-semibold text-ink tabular">{data ? formatAmount(data.today_withdrawals) : <Skeleton className="h-6 w-28" />}</dd>
        </div>
      </dl>

      <div className="mt-auto pt-5">
        {data && total > 0n ? (
          <figure>
            <div className="flex h-2.5 overflow-hidden rounded-full bg-mist" role="img" aria-label={`Répartition des flux du jour : ${depShare.toLocaleString("fr-FR")} % de dépôts`}>
              <div className="h-full bg-emerald" style={{ width: `${depShare}%` }} />
              <div className="h-full flex-1 bg-graphite" />
            </div>
            <figcaption className="mt-2 flex justify-between text-[12px] text-ink-muted tabular">
              <span>{depShare.toLocaleString("fr-FR")} % dépôts</span>
              <span>Flux net {formatAmount(dep - wit, { signed: true })}</span>
            </figcaption>
          </figure>
        ) : data ? (
          <p className="text-[13px] text-ink-muted">Aucun flux enregistré aujourd&apos;hui.</p>
        ) : null}
      </div>
    </section>
  );
}
