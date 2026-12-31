"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { ClientPicker } from "@/components/clients/client-picker";
import { TransactionTable } from "@/components/transactions/transaction-table";
import { PageHeader, Panel } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useTransactions } from "@/hooks/queries";
import { useDebounced } from "@/hooks/use-debounced";
import { useUrlState } from "@/hooks/use-url-state";

const PAGE_SIZE = 12;

export function DocumentsView() {
  const router = useRouter();
  const { params, set } = useUrlState();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const urlSearch = params.get("q") ?? "";
  const [search, setSearch] = useState(urlSearch);
  const debounced = useDebounced(search.trim(), 250);
  useEffect(() => {
    if (debounced !== urlSearch) set({ q: debounced || null, page: null });
    // Only the typed text drives the URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);
  const receipts = useTransactions({ page, page_size: PAGE_SIZE, search: urlSearch });

  return (
    <>
      <PageHeader title="Documents" crumbs={[{ label: "Documents" }]} description="Reçus des opérations enregistrées et relevés de compte des clients." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Panel title="Reçus" aside="Un reçu par transaction" bodyClassName="p-0" className="max-xl:order-2">
          <div className="border-b border-line p-3">
            <SearchInput label="Rechercher un reçu" placeholder="Référence, nom ou téléphone" value={search} onChange={setSearch} busy={!!search && receipts.isPlaceholderData} />
          </div>
          {receipts.isPending ? (
            <SkeletonRows rows={8} />
          ) : receipts.isError ? (
            <ErrorState className="m-4" error={receipts.error} onRetry={() => receipts.refetch()} />
          ) : receipts.data.results.length === 0 ? (
            <EmptyState title={urlSearch ? "Aucun reçu ne correspond" : "Aucun reçu"} description={urlSearch ? "Vérifiez la référence ou cherchez par nom." : "Un reçu est disponible dès qu'une opération est enregistrée."} />
          ) : (
            <>
              <TransactionTable rows={receipts.data.results} showAgent={false} showBalance={false} dimmed={receipts.isPlaceholderData} href={(t) => `/dashboard/documents/receipts/${t.id}`} />
              <Pagination page={page} pageSize={PAGE_SIZE} count={receipts.data.count} disabled={receipts.isPlaceholderData} onPageChange={(p) => set({ page: p === 1 ? null : p })} />
            </>
          )}
        </Panel>

        <Panel title="Établir un relevé" className="self-start" bodyClassName="p-3">
          <p className="mb-3 px-1 text-ink-soft">Choisissez le client, puis la période.</p>
          <ClientPicker onSelect={(c) => router.push(`/dashboard/clients/${c.id}/statement`)} listClassName="max-h-[420px]" />
        </Panel>
      </div>
    </>
  );
}
