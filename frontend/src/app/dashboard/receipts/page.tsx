"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileSpreadsheet, FileText, Printer } from "lucide-react";

import { ClientPicker } from "@/components/clients/client-picker";
import { SignedAmount } from "@/components/ui/amount";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/overlay";
import { PageHeader, SectionTitle } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useTransactions } from "@/hooks/queries";
import { relativeDay, TYPE_LABEL } from "@/lib/format";

export default function DocumentsPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [picker, setPicker] = useState(false);
  const list = useTransactions({ page });

  return (
    <div>
      <PageHeader
        index="06 — AKIBA Documents"
        title="Documents opérationnels"
        description="Reçus de transaction imprimables et exportables en PDF, relevés de portefeuille par période en CSV et PDF."
      />

      <div className="grid gap-10 lg:grid-cols-12">
        <section className="lg:col-span-8" aria-labelledby="receipts">
          <SectionTitle aside={list.data ? `${list.data.count} opération${list.data.count > 1 ? "s" : ""}` : undefined}>
            <span id="receipts" className="inline-flex items-center gap-2"><FileText className="size-4 text-emerald" aria-hidden />Reçus de transaction</span>
          </SectionTitle>
          {list.isPending ? (
            <SkeletonRows rows={6} />
          ) : list.isError ? (
            <ErrorState error={list.error} onRetry={() => list.refetch()} />
          ) : list.data.results.length === 0 ? (
            <EmptyState title="Aucun reçu disponible" description="Un reçu est disponible pour chaque dépôt ou retrait validé." />
          ) : (
            <>
              <ul className="divide-y divide-line border-y border-line">
                {list.data.results.map((t) => {
                  return (
                    <li key={t.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                      <span className="w-32 font-mono text-[12px] text-graphite">{t.reference}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-medium text-ink">{t.client.full_name}</span>
                        <span className="block text-[12px] text-ink-muted">{TYPE_LABEL[t.transaction_type]} · {relativeDay(t.created_at)}</span>
                      </span>
                      <SignedAmount value={t.amount} type={t.transaction_type} className="text-[14px]" />
                      <span className="flex gap-1">
                        <Link href={`/dashboard/receipts/${t.id}`} className="rounded px-2 py-1 text-[13px] font-medium text-graphite hover:bg-mist/60">Ouvrir</Link>
                        <Link href={`/dashboard/receipts/${t.id}?print=1`} className="rounded p-1.5 text-ink-muted hover:bg-mist/60 hover:text-ink" aria-label={`Imprimer le reçu ${t.reference}`}>
                          <Printer className="size-4" />
                        </Link>
                      </span>
                    </li>
                  );
                })}
              </ul>
              <Pagination className="mt-4" page={page} pageSize={10} count={list.data.count} onPageChange={setPage} disabled={list.isFetching} />
            </>
          )}
        </section>

        <aside className="lg:col-span-4" aria-labelledby="statements">
          <div className="rounded-[10px] bg-night p-6 text-paper">
            <FileSpreadsheet className="size-5 text-emerald" aria-hidden />
            <h2 id="statements" className="mt-4 text-xl font-semibold">Relevé de portefeuille</h2>
            <p className="mt-2 text-[13.5px] leading-relaxed text-mist/70">
              Choisissez un client et une période : dépôts, retraits, nombre d&apos;opérations et totaux, calculés sur l&apos;historique complet chargé depuis l&apos;API.
            </p>
            <Button variant="primary" className="mt-5 w-full" onClick={() => setPicker(true)}>
              Choisir un client
            </Button>
            <ul className="mt-5 space-y-1.5 border-t border-white/10 pt-4 text-[12.5px] text-mist/65">
              <li>Export CSV (séparateur « ; », compatible Excel)</li>
              <li>Export PDF et version imprimable</li>
              <li>Toutes les pages de l&apos;API sont chargées avant calcul</li>
            </ul>
          </div>
        </aside>
      </div>

      <Dialog open={picker} onClose={() => setPicker(false)} title="Relevé de portefeuille" description="Sélectionnez le client.">
        <ClientPicker autoFocus onSelect={(c) => router.push(`/dashboard/clients/${c.id}/statement`)} />
      </Dialog>
    </div>
  );
}
