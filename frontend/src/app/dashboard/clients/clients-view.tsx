"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowRightLeft, ArrowUpRight, UserPlus } from "lucide-react";

import { AgentFilter } from "@/components/agents/agent-filter";
import { AgentLabel } from "@/components/transactions/agent-label";
import { StatusBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { Segmented } from "@/components/ui/segmented";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { breakable, cellLink, LinkRow, Table, Td, Th } from "@/components/ui/table";
import { useClients } from "@/hooks/queries";
import { useDebounced } from "@/hooks/use-debounced";
import { useUrlState } from "@/hooks/use-url-state";
import type { ClientFilters } from "@/lib/clients";
import { cn } from "@/lib/cn";
import { formatDate, formatPhone } from "@/lib/format";
import { formatAmount } from "@/lib/money";
import { plural } from "@/lib/plural";
import { useSession } from "@/providers/session-provider";
import type { Client } from "@/types/api";

const PAGE_SIZE = 15;

const ORDERINGS: { value: NonNullable<ClientFilters["ordering"]>; label: string }[] = [
  { value: "-created_at", label: "Inscription la plus récente" },
  { value: "created_at", label: "Inscription la plus ancienne" },
  { value: "last_name", label: "Nom, de A à Z" },
  { value: "-balance", label: "Solde le plus élevé" },
  { value: "balance", label: "Solde le plus bas" },
];

function OperationShortcuts({ client }: { client: Client }) {
  if (!client.is_active) return null;
  const link = "grid size-8 place-items-center rounded-control";
  return (
    <span className="inline-flex gap-1">
      <Link href={`/dashboard/transactions/new?type=DEPOSIT&client=${client.id}`} aria-label={`Dépôt pour ${client.full_name}`} title="Dépôt" className={cn(link, "text-royal hover:bg-royal-wash")}>
        <ArrowDownLeft className="size-4" aria-hidden />
      </Link>
      <Link href={`/dashboard/transactions/new?type=WITHDRAWAL&client=${client.id}`} aria-label={`Retrait pour ${client.full_name}`} title="Retrait" className={cn(link, "text-brass hover:bg-brass-wash")}>
        <ArrowUpRight className="size-4" aria-hidden />
      </Link>
      <Link href={`/dashboard/transactions/new?type=TRANSFER&client=${client.id}`} aria-label={`Transfert depuis ${client.full_name}`} title="Transfert" className={cn(link, "text-ink hover:bg-muted")}>
        <ArrowRightLeft className="size-4" aria-hidden />
      </Link>
    </span>
  );
}

export function ClientsView() {
  const user = useSession();
  const isAdmin = user.role === "ADMIN";
  const { params, set } = useUrlState();

  const page = Math.max(1, Number(params.get("page")) || 1);
  const status = params.get("status") === "active" ? "active" : params.get("status") === "inactive" ? "inactive" : "all";
  const agent = params.get("agent") ?? "";
  const ordering = ORDERINGS.find((o) => o.value === params.get("ordering"))?.value ?? "-created_at";
  const urlSearch = params.get("q") ?? "";

  const [search, setSearch] = useState(urlSearch);
  const debounced = useDebounced(search.trim(), 250);
  useEffect(() => {
    if (debounced !== urlSearch) set({ q: debounced || null, page: null });
    // Only the typed text drives the URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const clients = useClients({
    page,
    page_size: PAGE_SIZE,
    search: urlSearch,
    is_active: status === "all" ? undefined : status === "active",
    created_by: isAdmin && agent ? agent : undefined,
    ordering,
  });
  const filtered = !!urlSearch || status !== "all" || !!agent;
  const clear = () => {
    setSearch("");
    set({ q: null, status: null, agent: null, page: null });
  };

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Clients" }]}
        title="Clients"
        description={clients.data && !filtered ? (isAdmin ? plural(clients.data.count, "fiche enregistrée", "fiches enregistrées") : `${plural(clients.data.count, "client")} dans votre portefeuille`) : undefined}
        actions={
          <ButtonLink href="/dashboard/clients/new">
            <UserPlus className="size-4" aria-hidden /> Nouveau client
          </ButtonLink>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <SearchInput className="min-w-60 flex-1 max-md:basis-full" label="Rechercher un client" placeholder="Nom, téléphone ou numéro de pièce" value={search} onChange={setSearch} busy={!!search && clients.isPlaceholderData} />
        <Segmented
          label="Statut"
          value={status}
          onChange={(v) => set({ status: v === "all" ? null : v, page: null })}
          options={[
            { value: "all", label: "Tous" },
            { value: "active", label: "Actifs" },
            { value: "inactive", label: "Désactivés" },
          ]}
        />
        {isAdmin && <AgentFilter value={agent} onChange={(v) => set({ agent: v, page: null })} className="w-48 max-md:min-w-40 max-md:flex-1" />}
        <Select aria-label="Trier les clients" value={ordering} onChange={(e) => set({ ordering: e.target.value === "-created_at" ? null : e.target.value, page: null })} className="w-60 max-md:min-w-40 max-md:flex-1">
          {ORDERINGS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </div>

      <div className="border-t-2 border-ink">
        {clients.isPending ? (
          <SkeletonRows rows={10} />
        ) : clients.isError ? (
          <ErrorState className="mt-4" error={clients.error} onRetry={() => clients.refetch()} />
        ) : clients.data.results.length === 0 ? (
          filtered ? (
            <EmptyState
              title="Aucun client ne correspond"
              description="Essayez le nom seul, ou retirez un filtre."
              action={
                <Button variant="outline" onClick={clear}>
                  Retirer les filtres
                </Button>
              }
            />
          ) : (
            <EmptyState title="Aucun client enregistré" description="Créez la première fiche : son wallet s'ouvre automatiquement à 0 FCFA." action={<ButtonLink href="/dashboard/clients/new">Nouveau client</ButtonLink>} />
          )
        ) : (
          <div className={cn("@container transition-opacity", clients.isPlaceholderData && "opacity-55")}>
            <div className="hidden md:block">
              <Table label="Clients">
                <thead>
                  <tr>
                    <Th>Client</Th>
                    <Th>Téléphone</Th>
                    <Th right>
                      Solde <span className="font-normal opacity-80">FCFA</span>
                    </Th>
                    <Th>Statut</Th>
                    {isAdmin && <Th>Enregistré par</Th>}
                    <Th className="@max-[860px]:hidden">Inscription</Th>
                    <Th>
                      <span className="sr-only">Opérations</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {clients.data.results.map((c) => (
                    <LinkRow key={c.id} href={`/dashboard/clients/${c.id}`}>
                      <Td>
                        <Link href={`/dashboard/clients/${c.id}`} className={cellLink}>
                          {c.full_name}
                        </Link>
                      </Td>
                      <Td className="tabular whitespace-nowrap">{formatPhone(c.phone_number)}</Td>
                      <Td right className="font-semibold whitespace-nowrap">
                        {formatAmount(c.wallet.balance, { currency: false })}
                      </Td>
                      <Td>
                        <StatusBadge active={c.is_active} />
                      </Td>
                      {isAdmin && (
                        <Td className={breakable}>
                          <AgentLabel agent={c.created_by} />
                        </Td>
                      )}
                      <Td className="tabular whitespace-nowrap @max-[860px]:hidden">{formatDate(c.created_at)}</Td>
                      <Td right className="pl-0">
                        <OperationShortcuts client={c} />
                      </Td>
                    </LinkRow>
                  ))}
                </tbody>
              </Table>
            </div>
            <ul className="divide-y divide-line md:hidden">
              {clients.data.results.map((c) => (
                <li key={c.id}>
                  <Link href={`/dashboard/clients/${c.id}`} className="flex min-h-16 items-center justify-between gap-4 py-2.5 active:bg-canvas">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{c.full_name}</span>
                      <span className="tabular block text-[13px] text-ink-soft">{formatPhone(c.phone_number)}</span>
                    </span>
                    <span className="text-right">
                      <span className="tabular block font-semibold whitespace-nowrap">{formatAmount(c.wallet.balance)}</span>
                      {!c.is_active && <StatusBadge active={false} />}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        {clients.data && <Pagination page={page} pageSize={PAGE_SIZE} count={clients.data.count} disabled={clients.isPlaceholderData} onPageChange={(p) => set({ page: p === 1 ? null : p })} />}
      </div>
    </>
  );
}
