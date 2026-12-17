"use client";

import { use, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, FileSpreadsheet, Printer, RefreshCw } from "lucide-react";

import { LogoMark } from "@/components/brand/logo";
import { TransactionTypeTag } from "@/components/transactions/transaction-type";
import { SignedAmount } from "@/components/ui/amount";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { Segmented } from "@/components/ui/segmented";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, InlineNotice } from "@/components/ui/states";
import { qk, useClient, useWallet } from "@/hooks/queries";
import { buildStatementPdf } from "@/lib/documents";
import { dayKey, formatDateTime, fullName, shortRef } from "@/lib/format";
import { formatAmount } from "@/lib/money";
import { downloadBytes } from "@/lib/pdf";
import { filterByPeriod, statementToCsv, summarize, type StatementPeriod } from "@/lib/statement";
import { listAllTransactions } from "@/lib/transactions";
import { useSession } from "@/providers/session-provider";

type Preset = "month" | "last-month" | "30d" | "year" | "custom";

function presetPeriod(p: Exclude<Preset, "custom">): StatementPeriod {
  const today = dayKey(new Date());
  const [y, m] = today.split("-").map(Number) as [number, number];
  const pad = (v: number) => String(v).padStart(2, "0");
  const lastDay = (yy: number, mm: number) => new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  if (p === "month") return { from: `${y}-${pad(m)}-01`, to: today };
  if (p === "last-month") {
    const py = m === 1 ? y - 1 : y;
    const pm = m === 1 ? 12 : m - 1;
    return { from: `${py}-${pad(pm)}-01`, to: `${py}-${pad(pm)}-${pad(lastDay(py, pm))}` };
  }
  if (p === "30d") {
    const d = new Date();
    d.setDate(d.getDate() - 29);
    return { from: dayKey(d), to: today };
  }
  return { from: `${y}-01-01`, to: today };
}

const fmtDay = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC", day: "2-digit", month: "long", year: "numeric" });

export default function StatementPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const me = useSession();
  const client = useClient(id);
  const wallet = useWallet(id);
  const [preset, setPreset] = useState<Preset>("month");
  const [custom, setCustom] = useState<StatementPeriod>(() => presetPeriod("month"));
  const [progress, setProgress] = useState<{ loaded: number; total: number } | null>(null);
  const [generatedAt, setGeneratedAt] = useState(() => new Date());

  const period = preset === "custom" ? custom : presetPeriod(preset);
  const periodInvalid = period.from > period.to;

  const all = useQuery({
    queryKey: qk.statement(id),
    queryFn: async ({ signal }) => {
      setProgress(null);
      const r = await listAllTransactions({ client: id }, { signal, onProgress: (loaded, total) => setProgress({ loaded, total }) });
      setGeneratedAt(new Date());
      return r;
    },
    staleTime: 0,
  });

  const summary = useMemo(() => (all.data && !periodInvalid ? summarize(filterByPeriod(all.data.results, period)) : null), [all.data, period, periodInvalid]);
  const agentScoped = me.role === "AGENT";

  const exportCsv = () => {
    if (!summary || !client.data) return;
    const csv = statementToCsv(summary, { clientName: fullName(client.data), clientId: id, walletId: wallet.data?.id, period, generatedAt });
    downloadBytes(csv, `releve-akiba-${shortRef(id)}-${period.from}_${period.to}.csv`, "text/csv;charset=utf-8");
  };
  const exportPdf = () => {
    if (!summary || !client.data) return;
    downloadBytes(
      buildStatementPdf(summary, { client: client.data, walletId: wallet.data?.id, period, generatedAt, agentScoped }),
      `releve-akiba-${shortRef(id)}-${period.from}_${period.to}.pdf`,
      "application/pdf",
    );
  };

  if (client.isError) return <ErrorState error={client.error} onRetry={() => client.refetch()} />;
  const name = client.data ? fullName(client.data) : "…";
  const ready = !!summary && !!client.data;

  return (
    <div>
      <div className="no-print">
        <PageHeader
          index="06 — AKIBA Documents · Relevé"
          title="Relevé de portefeuille"
          description="Calculé sur l'historique complet du client, chargé page par page depuis l'API."
          crumbs={[{ label: "Clients", href: "/dashboard/clients" }, { label: name, href: `/dashboard/clients/${id}` }, { label: "Relevé" }]}
          actions={
            <>
              <Button variant="outline" onClick={exportCsv} disabled={!ready}><FileSpreadsheet className="size-4" aria-hidden />CSV</Button>
              <Button variant="outline" onClick={() => window.print()} disabled={!ready}><Printer className="size-4" aria-hidden />Imprimer</Button>
              <Button variant="prune" onClick={exportPdf} disabled={!ready}><Download className="size-4" aria-hidden />PDF</Button>
            </>
          }
        />

        <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end">
          <Segmented
            label="Période"
            value={preset}
            onChange={setPreset}
            options={[
              { value: "month", label: "Ce mois" },
              { value: "last-month", label: "Mois dernier" },
              { value: "30d", label: "30 jours" },
              { value: "year", label: "Année" },
              { value: "custom", label: "Personnalisée" },
            ]}
            className="flex-wrap"
          />
          {preset === "custom" && (
            <div className="flex gap-3">
              <Field label="Du">{(p) => <Input {...p} type="date" value={custom.from} max={custom.to} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} className="h-10" />}</Field>
              <Field label="Au">{(p) => <Input {...p} type="date" value={custom.to} min={custom.from} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} className="h-10" />}</Field>
            </div>
          )}
          <button onClick={() => all.refetch()} disabled={all.isFetching} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-prune hover:underline disabled:opacity-50 lg:ml-auto">
            <RefreshCw className={`size-3.5 ${all.isFetching ? "animate-spin" : ""}`} aria-hidden /> Recharger l&apos;historique
          </button>
        </div>

        {agentScoped && (
          <InlineNotice tone="warning" className="mb-6" title="Relevé limité à vos opérations">
            Le backend ne renvoie aux agents que les opérations qu&apos;ils ont effectuées. Ce relevé n&apos;inclut pas les opérations d&apos;autres agents sur ce portefeuille.
          </InlineNotice>
        )}
        {periodInvalid && <InlineNotice tone="danger" className="mb-6">La date de début doit précéder la date de fin.</InlineNotice>}
      </div>

      {all.isError ? (
        <ErrorState error={all.error} onRetry={() => all.refetch()} />
      ) : !all.data ? (
        <div className="space-y-3">
          <p className="text-[13px] text-ink-muted tabular">
            Chargement de l&apos;historique{progress ? ` : ${progress.loaded} / ${progress.total} opérations` : "…"}
          </p>
          <SkeletonRows rows={6} />
        </div>
      ) : summary ? (
        <article className="print-area rounded-[10px] border border-line bg-warm-white">
          <header className="flex flex-col gap-4 border-b border-line p-6 sm:flex-row sm:items-start sm:justify-between md:p-8">
            <div>
              <div className="flex items-center gap-2"><LogoMark className="size-7" /><span className="font-display text-lg font-bold tracking-[-0.045em] text-prune">akiba</span></div>
              <h2 className="mt-5 text-[24px] font-semibold text-prune-deep">{name}</h2>
              <p className="text-[13px] text-ink-muted tabular">{client.data?.phone_number}</p>
              <p className="mt-1 font-mono text-[11px] text-ink-muted">Wallet {wallet.data ? wallet.data.id : <Skeleton className="inline-block h-3 w-40 align-middle" />}</p>
            </div>
            <div className="sm:text-right">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-signal">Relevé de portefeuille</p>
              <p className="mt-2 text-[15px] font-medium text-ink">Du {fmtDay(period.from)}</p>
              <p className="text-[15px] font-medium text-ink">au {fmtDay(period.to)}</p>
              <p className="mt-2 text-[11.5px] text-ink-muted">Généré le {formatDateTime(generatedAt.toISOString())}</p>
            </div>
          </header>

          <dl className="grid grid-cols-2 border-b border-line md:grid-cols-4">
            {[
              { label: "Opérations", value: String(summary.count) },
              { label: "Total dépôts", value: formatAmount(summary.totalDeposits), tone: "text-success" },
              { label: "Total retraits", value: formatAmount(summary.totalWithdrawals) },
              { label: "Flux net", value: formatAmount(summary.netFlow, { signed: true }) },
            ].map((k, i) => (
              <div key={k.label} className={`p-5 md:p-6 ${i % 2 ? "border-l border-line" : ""} ${i >= 2 ? "border-t border-line md:border-t-0" : ""} ${i === 2 ? "md:border-l" : ""}`}>
                <dt className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">{k.label}</dt>
                <dd className={`mt-1 font-display text-[22px] font-semibold tabular ${k.tone ?? "text-ink"}`}>{k.value}</dd>
              </div>
            ))}
          </dl>

          <div className="p-6 md:p-8">
            {summary.count === 0 ? (
              <EmptyState title="Aucune opération sur la période" description="Choisissez une autre période." />
            ) : (
              <table className="w-full text-left text-[13.5px]">
                <thead>
                  <tr className="border-b border-prune-deep/80 text-[11px] uppercase tracking-[0.12em] text-ink-muted">
                    <th scope="col" className="py-2 pr-3 font-medium">Date</th>
                    <th scope="col" className="hidden py-2 pr-3 font-medium sm:table-cell">Référence</th>
                    <th scope="col" className="py-2 pr-3 font-medium">Type</th>
                    <th scope="col" className="py-2 text-right font-medium">Montant</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.transactions.map((t) => (
                    <tr key={t.id} className="print-break-avoid border-b border-line">
                      <td className="py-2.5 pr-3 whitespace-nowrap text-ink-muted">{formatDateTime(t.created_at)}</td>
                      <td className="hidden py-2.5 pr-3 font-mono text-[11.5px] text-prune sm:table-cell" title={t.id}>{t.id}</td>
                      <td className="py-2.5 pr-3"><TransactionTypeTag type={t.transaction_type} /></td>
                      <td className="py-2.5 text-right"><SignedAmount value={t.amount} type={t.transaction_type} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div className="mt-8 space-y-1 border-t border-line pt-4 text-[11.5px] leading-relaxed text-ink-muted">
              <p>
                Calculé sur {all.data.count} opération{all.data.count > 1 ? "s" : ""} chargée{all.data.count > 1 ? "s" : ""} intégralement ({summary.count} sur la période).
                {agentScoped ? " Périmètre : vos opérations uniquement." : " Périmètre : toutes les opérations du portefeuille renvoyées par l'API."}
              </p>
              <p>Soldes d&apos;ouverture et de clôture : non fournis par l&apos;API. Le flux net (dépôts − retraits) n&apos;est pas un solde.</p>
            </div>
          </div>
        </article>
      ) : null}
    </div>
  );
}
