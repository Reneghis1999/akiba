"use client";

import { FileDown, Printer, Sheet } from "lucide-react";

import { Logo } from "@/components/brand/logo";
import { Desk } from "./desk";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Equation } from "@/components/ui/equation";
import { PageHeader } from "@/components/ui/page-header";
import { Segmented } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState, InlineNotice } from "@/components/ui/states";
import { Table, Td, Th } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { useClient, useDownloadStatement, useStatement } from "@/hooks/queries";
import { useUrlState } from "@/hooks/use-url-state";
import { dayKey, formatDate, formatDateTime, formatPhone, formatPlainDate, formatTime } from "@/lib/format";
import { formatAmount } from "@/lib/money";
import { matchPreset, PERIOD_LABEL, presetPeriod, type PeriodPreset } from "@/lib/periods";
import { plural } from "@/lib/plural";
import type { Statement } from "@/types/api";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function StatementSheet({ statement: s }: { statement: Statement }) {
  const bare = { currency: false };
  return (
    <article className="print-sheet w-full max-w-[960px] bg-paper p-4 shadow-sheet sm:p-10" aria-label="Relevé de compte">
      <div className="flex items-start justify-between gap-4">
        <Logo />
        <div className="text-right">
          <p className="text-[18px] leading-tight font-semibold">Relevé de compte</p>
          <p className="text-ink-soft">
            Du {formatPlainDate(s.date_from)} au {formatPlainDate(s.date_to)}
          </p>
        </div>
      </div>
      <div className="mt-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <div>
          <p className="text-[20px] leading-tight font-semibold">{s.client.full_name}</p>
          <p className="tabular text-ink-soft">{formatPhone(s.client.phone_number)}</p>
        </div>
        <p className="font-mono text-[13px] break-all text-ink-soft">Wallet {s.wallet}</p>
      </div>
      <Equation
        sheet
        className="print-keep mt-5 border-y border-ink py-1"
        terms={[
          { label: "Solde d'ouverture", value: s.opening_balance },
          { label: "Dépôts", value: s.total_deposits, sign: "+", tone: "deposit", note: plural(s.deposits_count, "opération") },
          { label: "Retraits", value: s.total_withdrawals, sign: "−", tone: "withdrawal", note: plural(s.withdrawals_count, "opération") },
          { label: "Solde de clôture", value: s.closing_balance },
        ]}
      />
      {s.transactions.length === 0 ? (
        <p className="mt-6">Aucune opération sur cette période.</p>
      ) : (
        <>
          <div className="mt-4 max-md:hidden print:block">
            <Table label="Opérations de la période">
              <thead>
                <tr>
                  <Th>Date</Th>
                  <Th>Référence</Th>
                  <Th>Agent</Th>
                  <Th right movement="deposit">
                    Dépôt
                  </Th>
                  <Th right movement="withdrawal">
                    Retrait
                  </Th>
                  <Th right>
                    Solde
                  </Th>
                </tr>
              </thead>
              <tbody>
                {s.transactions.map((t) => (
                  <tr key={t.id}>
                    <Td className="tabular h-9 whitespace-nowrap">
                      {formatDate(t.created_at)} <span className="text-ink-soft">{formatTime(t.created_at)}</span>
                    </Td>
                    <Td className="h-9 font-mono text-[13px] whitespace-nowrap">{t.reference}</Td>
                    <Td className="h-9 [overflow-wrap:anywhere]">{t.performed_by.full_name}</Td>
                    <Td right movement="deposit" className="h-9 whitespace-nowrap">
                      {t.transaction_type === "DEPOSIT" ? formatAmount(t.amount, bare) : ""}
                    </Td>
                    <Td right movement="withdrawal" className="h-9 whitespace-nowrap">
                      {t.transaction_type === "WITHDRAWAL" ? formatAmount(t.amount, bare) : ""}
                    </Td>
                    <Td right className="h-9 font-semibold whitespace-nowrap">
                      {formatAmount(t.balance_after, bare)}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
          <ul className="mt-3 divide-y divide-line md:hidden print:hidden">
            {s.transactions.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
                <span>
                  <span className="tabular block">
                    {formatDate(t.created_at)}, {formatTime(t.created_at)}
                  </span>
                  <span className="block font-mono text-[12px] text-ink-soft">{t.reference}</span>
                </span>
                <span className="tabular text-right">
                  <span className="block font-semibold">
                    {t.transaction_type === "DEPOSIT" ? "+" : "−"}
                    {formatAmount(t.amount)}
                  </span>
                  <span className="block text-[13px] text-ink-soft">{formatAmount(t.balance_after)}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="mt-6 text-[13px] text-ink-soft">
        {plural(s.count, "opération")} sur la période. Montants en FCFA. Établi le {formatDateTime(s.generated_at)} par {s.generated_by.full_name}.
      </p>
    </article>
  );
}

export function StatementView({ clientId }: { clientId: string }) {
  const { params, set } = useUrlState();
  const { notify } = useToast();
  const today = dayKey(new Date());
  const fallback = presetPeriod("month", today);
  const from = params.get("from") ?? fallback.date_from;
  const to = params.get("to") ?? fallback.date_to;
  const period = { date_from: from, date_to: to };
  const valid = DATE.test(from) && DATE.test(to) && from <= to;

  const client = useClient(clientId);
  const statement = useStatement(clientId, valid ? period : null);
  const download = useDownloadStatement(clientId);
  const preset = matchPreset(period, today);
  const ready = valid && !!statement.data && !statement.isError;

  const save = (format: "pdf" | "csv") => download.mutate({ period, format }, { onError: (e) => notify({ tone: "error", title: "Relevé non téléchargé", description: e.message }) });
  const saving = download.isPending ? download.variables.format : null;

  return (
    <>
      <PageHeader
        className="no-print"
        title="Relevé de compte"
        crumbs={[{ label: "Clients", href: "/dashboard/clients" }, { label: client.data?.full_name ?? "Client", href: `/dashboard/clients/${clientId}` }, { label: "Relevé" }]}
        actions={
          <>
            <Button variant="outline" onClick={() => window.print()} disabled={!ready}>
              <Printer className="size-4" aria-hidden /> Imprimer
            </Button>
            <Button variant="outline" onClick={() => save("csv")} disabled={!ready || !!saving} loading={saving === "csv"}>
              {saving !== "csv" && <Sheet className="size-4" aria-hidden />} CSV
            </Button>
            <Button className="max-sm:order-first max-sm:basis-full" onClick={() => save("pdf")} disabled={!ready || !!saving} loading={saving === "pdf"}>
              {saving !== "pdf" && <FileDown className="size-4" aria-hidden />} Télécharger le PDF
            </Button>
          </>
        }
      />

      <div className="no-print mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Segmented
          label="Période"
          className="max-sm:w-full"
          value={preset ?? "custom"}
          onChange={(v) => {
            if (v === "custom") return;
            const p = presetPeriod(v as PeriodPreset, today);
            set({ from: p.date_from, to: p.date_to });
          }}
          options={(Object.keys(PERIOD_LABEL) as PeriodPreset[]).map((p) => ({ value: p as PeriodPreset | "custom", label: PERIOD_LABEL[p] }))}
        />
        <label className="flex items-center gap-2">
          <span className="w-5">Du</span> <Input type="date" className="w-40" value={from} max={to || today} onChange={(e) => set({ from: e.target.value, to })} />
        </label>
        <label className="flex items-center gap-2">
          <span className="w-5">au</span> <Input type="date" className="w-40" value={to} min={from || undefined} max={today} onChange={(e) => set({ from, to: e.target.value })} />
        </label>
      </div>

      {!valid ? (
        <InlineNotice tone="warning" className="max-w-[960px]">
          Indiquez une date de début et une date de fin, dans cet ordre.
        </InlineNotice>
      ) : statement.isPending ? (
        <Skeleton className="h-[560px] max-w-[960px]" />
      ) : statement.isError ? (
        <ErrorState error={statement.error} onRetry={() => statement.refetch()} className="max-w-[960px]" />
      ) : (
        <Desk>
          <StatementSheet statement={statement.data} />
        </Desk>
      )}
    </>
  );
}
