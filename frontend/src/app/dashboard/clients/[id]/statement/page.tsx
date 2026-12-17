"use client";

import { use, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, FileSpreadsheet, Printer, RefreshCw } from "lucide-react";

import { LogoMark } from "@/components/brand/logo";
import { TransactionTypeTag } from "@/components/transactions/transaction-type";
import { Amount, SignedAmount } from "@/components/ui/amount";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { Segmented } from "@/components/ui/segmented";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, InlineNotice } from "@/components/ui/states";
import { qk, useClient, useWallet } from "@/hooks/queries";
import { buildStatementPdf } from "@/lib/documents";
import { dayKey, formatDateTime, fullName, shortRef } from "@/lib/format";
import { formatAmount, toCents } from "@/lib/money";
import { downloadBytes } from "@/lib/pdf";
import { statementToCsv, summarize, type StatementPeriod } from "@/lib/statement";
import { listAllTransactions, listTransactions } from "@/lib/transactions";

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

function dayBefore(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

const fmtDay = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC", day: "2-digit", month: "long", year: "numeric" });

export default function StatementPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const client = useClient(id);
  const wallet = useWallet(id);
  const [preset, setPreset] = useState<Preset>("month");
  const [custom, setCustom] = useState<StatementPeriod>(() => presetPeriod("month"));
  const [progress, setProgress] = useState<{ loaded: number; total: number } | null>(null);
  const [generatedAt, setGeneratedAt] = useState(() => new Date());

  const period = preset === "custom" ? custom : presetPeriod(preset);
  const periodInvalid = period.from > period.to;

  // The period is filtered by Django (Africa/Lome days); every page is loaded.
  // The opening balance comes from the last operation before the period (or 0).
  const all = useQuery({
    queryKey: qk.statement(id, period.from, period.to),
    queryFn: async ({ signal }) => {
      setProgress(null);
      const [inPeriod, previous] = await Promise.all([
        listAllTransactions(
          { client: id, created_after: period.from, created_before: period.to },
          { signal, onProgress: (loaded, total) => setProgress({ loaded, total }) },
        ),
        listTransactions({ client: id, created_before: dayBefore(period.from), page_size: 1 }, signal),
      ]);
      setGeneratedAt(new Date());
      const last = previous.results[0];
      return { ...inPeriod, opening: last ? toCents(last.balance_after) : 0n };
    },
    enabled: !periodInvalid,
    staleTime: 0,
  });

  const summary = useMemo(() => (all.data ? summarize(all.data.results, all.data.opening) : null), [all.data]);

  const exportCsv = () => {
    if (!summary || !client.data) return;
    const csv = statementToCsv(summary, { clientName: fullName(client.data), clientId: id, walletId: wallet.data?.id, period, generatedAt });
    downloadBytes(csv, `releve-akiba-${shortRef(id)}-${period.from}_${period.to}.csv`, "text/csv;charset=utf-8");
  };
  const exportPdf = () => {
    if (!summary || !client.data) return;
    downloadBytes(
      buildStatementPdf(summary, { client: client.data, walletId: wallet.data?.id, period, generatedAt }),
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
          description="Opérations de la période chargées intégralement ; soldes enregistrés par le serveur sur chaque opération."
          crumbs={[{ label: "Clients", href: "/dashboard/clients" }, { label: name, href: `/dashboard/clients/${id}` }, { label: "Relevé" }]}
          actions={
            <>
              <Button variant="outline" onClick={exportCsv} disabled={!ready}><FileSpreadsheet className="size-4" aria-hidden />CSV</Button>
              <Button variant="outline" onClick={() => window.print()} disabled={!ready}><Printer className="size-4" aria-hidden />Imprimer</Button>
              <Button variant="graphite" onClick={exportPdf} disabled={!ready}><Download className="size-4" aria-hidden />PDF</Button>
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
          <button onClick={() => all.refetch()} disabled={all.isFetching} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-graphite hover:underline disabled:opacity-50 lg:ml-auto">
            <RefreshCw className={`size-3.5 ${all.isFetching ? "animate-spin" : ""}`} aria-hidden /> Recharger l&apos;historique
          </button>
        </div>

        {periodInvalid && <InlineNotice tone="danger" className="mb-6">La date de début doit précéder la date de fin.</InlineNotice>}
      </div>

      {periodInvalid ? null : all.isError ? (
        <ErrorState error={all.error} onRetry={() => all.refetch()} />
      ) : !all.data ? (
        <div className="space-y-3">
          <p className="text-[13px] text-ink-muted tabular">
            Chargement de l&apos;historique{progress ? ` : ${progress.loaded} / ${progress.total} opérations` : "…"}
          </p>
          <SkeletonRows rows={6} />
        </div>
      ) : summary ? (
        <article className="print-area rounded-[10px] border border-line bg-paper">
          <header className="flex flex-col gap-4 border-b border-line p-6 sm:flex-row sm:items-start sm:justify-between md:p-8">
            <div>
              <div className="flex items-center gap-2"><LogoMark className="size-7" /><span className="font-display text-lg font-bold tracking-[-0.045em] text-graphite">akiba</span></div>
              <h2 className="mt-5 text-[24px] font-semibold text-night">{name}</h2>
              <p className="text-[13px] text-ink-muted tabular">{client.data?.phone_number}</p>
              <p className="mt-1 font-mono text-[11px] text-ink-muted">Wallet {wallet.data ? wallet.data.id : <Skeleton className="inline-block h-3 w-40 align-middle" />}</p>
            </div>
            <div className="sm:text-right">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-emerald">Relevé de portefeuille</p>
              <p className="mt-2 text-[15px] font-medium text-ink">Du {fmtDay(period.from)}</p>
              <p className="text-[15px] font-medium text-ink">au {fmtDay(period.to)}</p>
              <p className="mt-2 text-[11.5px] text-ink-muted">Généré le {formatDateTime(generatedAt.toISOString())}</p>
            </div>
          </header>

          <dl className="grid grid-cols-2 border-b border-line md:grid-cols-4">
            {[
              { label: "Solde d'ouverture", value: formatAmount(summary.openingBalance) },
              { label: `Dépôts · ${summary.deposits.length}`, value: formatAmount(summary.totalDeposits, { signed: true }), tone: "text-success" },
              { label: `Retraits · ${summary.withdrawals.length}`, value: formatAmount(-summary.totalWithdrawals, { signed: true }) },
              { label: "Solde de clôture", value: formatAmount(summary.closingBalance), strong: true },
            ].map((k, i) => (
              <div key={k.label} className={`p-5 md:p-6 ${i % 2 ? "border-l border-line" : ""} ${i >= 2 ? "border-t border-line md:border-t-0" : ""} ${i === 2 ? "md:border-l" : ""} ${k.strong ? "bg-night text-paper" : ""}`}>
                <dt className={`text-[11px] uppercase tracking-[0.14em] ${k.strong ? "text-night-muted" : "text-ink-muted"}`}>{k.label}</dt>
                <dd className={`mt-1 font-display text-[22px] font-semibold tabular ${k.strong ? "text-paper" : (k.tone ?? "text-ink")}`}>{k.value}</dd>
              </div>
            ))}
          </dl>

          <div className="p-6 md:p-8">
            {summary.count === 0 ? (
              <EmptyState title="Aucune opération sur la période" description="Choisissez une autre période." />
            ) : (
              <table className="w-full text-left text-[13.5px]">
                <thead>
                  <tr className="border-b border-night/80 text-[11px] uppercase tracking-[0.12em] text-ink-muted">
                    <th scope="col" className="py-2 pr-3 font-medium">Date</th>
                    <th scope="col" className="hidden py-2 pr-3 font-medium sm:table-cell">Référence</th>
                    <th scope="col" className="py-2 pr-3 font-medium">Type</th>
                    <th scope="col" className="py-2 pr-3 text-right font-medium">Montant</th>
                    <th scope="col" className="hidden py-2 text-right font-medium md:table-cell">Solde après</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.transactions.map((t) => (
                    <tr key={t.id} className="print-break-avoid border-b border-line">
                      <td className="py-2.5 pr-3 whitespace-nowrap text-ink-muted">{formatDateTime(t.created_at)}</td>
                      <td className="hidden py-2.5 pr-3 font-mono text-[12px] text-graphite sm:table-cell">{t.reference}</td>
                      <td className="py-2.5 pr-3"><TransactionTypeTag type={t.transaction_type} /></td>
                      <td className="py-2.5 pr-3 text-right"><SignedAmount value={t.amount} type={t.transaction_type} /></td>
                      <td className="hidden py-2.5 text-right text-ink-muted md:table-cell"><Amount value={t.balance_after} currencyClassName="text-[9.5px]" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div className="mt-8 space-y-1 border-t border-line pt-4 text-[11.5px] leading-relaxed text-ink-muted">
              <p>
                {all.data.count} opération{all.data.count > 1 ? "s" : ""} sur la période, chargée{all.data.count > 1 ? "s" : ""} intégralement.
                Solde d&apos;ouverture + dépôts − retraits = solde de clôture.
              </p>
              <p>Chaque solde provient de l&apos;enregistrement serveur de l&apos;opération (solde avant / après) ; aucun montant n&apos;est recalculé côté navigateur.</p>
            </div>
          </div>
        </article>
      ) : null}
    </div>
  );
}
