"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Eye, MoreHorizontal, Pencil, UserPlus, Users, Wallet } from "lucide-react";

import { AgentFilter } from "@/components/agents/agent-filter";
import { AgentLabel } from "@/components/transactions/agent-label";
import { StatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { Menu, menuItemClass } from "@/components/ui/menu";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { Segmented } from "@/components/ui/segmented";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useClients } from "@/hooks/queries";
import { useDebounced } from "@/hooks/use-debounced";
import { useUrlState } from "@/hooks/use-url-state";
import { cn } from "@/lib/cn";
import { formatDate, fullName, initials } from "@/lib/format";
import { useSession } from "@/providers/session-provider";
import type { Client } from "@/types/api";

const PAGE_SIZES = [10, 25, 50];

function RowActions({ client }: { client: Client }) {
  return (
    <Menu
      label={`Actions pour ${fullName(client)}`}
      trigger={({ toggle, open, id }) => (
        <button onClick={toggle} aria-expanded={open} aria-controls={id} aria-haspopup="menu" className="rounded p-1.5 text-ink-muted hover:bg-mist/60 hover:text-ink" aria-label={`Actions pour ${fullName(client)}`}>
          <MoreHorizontal className="size-4" />
        </button>
      )}
    >
      {(close) => (
        <>
          <Link role="menuitem" href={`/dashboard/clients/${client.id}`} onClick={close} className={menuItemClass}><Eye className="size-4 text-ink-muted" />Fiche client</Link>
          <Link role="menuitem" href={`/dashboard/clients/${client.id}#wallet`} onClick={close} className={menuItemClass}><Wallet className="size-4 text-ink-muted" />Wallet</Link>
          <Link role="menuitem" href={`/dashboard/transactions/new?client=${client.id}&type=DEPOSIT`} onClick={close} className={menuItemClass}><ArrowDownLeft className="size-4 text-emerald" />Dépôt</Link>
          <Link role="menuitem" href={`/dashboard/transactions/new?client=${client.id}&type=WITHDRAWAL`} onClick={close} className={menuItemClass}><ArrowUpRight className="size-4 text-graphite" />Retrait</Link>
          <Link role="menuitem" href={`/dashboard/clients/${client.id}/edit`} onClick={close} className={menuItemClass}><Pencil className="size-4 text-ink-muted" />Modifier</Link>
        </>
      )}
    </Menu>
  );
}

export function ClientsView() {
  const { params, set } = useUrlState();
  const user = useSession();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const pageSize = PAGE_SIZES.includes(Number(params.get("size"))) ? Number(params.get("size")) : 10;
  const [search, setSearch] = useState(params.get("q") ?? "");
  const debounced = useDebounced(search.trim(), 300);

  useEffect(() => {
    if ((params.get("q") ?? "") !== debounced) set({ q: debounced, page: null });
  }, [debounced, params, set]);

  const status = params.get("status") === "active" ? "active" : params.get("status") === "inactive" ? "inactive" : "all";
  const agentId = user.role === "ADMIN" ? (params.get("agent") ?? undefined) : undefined;
  const query = useClients({
    page,
    search: params.get("q") ?? "",
    page_size: pageSize,
    is_active: status === "all" ? undefined : status === "active",
    created_by: agentId,
  });
  const filtered = !!(params.get("q") || status !== "all" || agentId);
  const data = query.data;

  // If the page falls out of range (e.g. after a search), DRF answers 404 "Invalid page."
  const outOfRange = query.isError && page > 1;
  useEffect(() => {
    if (outOfRange) set({ page: null });
  }, [outOfRange, set]);

  return (
    <div>
      <PageHeader
        index="02 — Registre"
        title="Clients"
        description={user.role === "ADMIN" ? "Tous les clients de la plateforme." : "Les clients que vous avez enregistrés."}
        actions={
          <ButtonLink href="/dashboard/clients/new">
            <UserPlus className="size-4" aria-hidden /> Nouveau client
          </ButtonLink>
        }
      />

      <div className="mb-5 flex flex-col flex-wrap gap-3 sm:flex-row sm:items-center">
        <SearchInput
          label="Rechercher un client"
          value={search}
          onChange={setSearch}
          placeholder="Nom, téléphone, email ou n° de pièce"
          className="sm:max-w-md sm:flex-1"
        />
        <Segmented
          label="Statut"
          value={status}
          onChange={(v) => set({ status: v === "all" ? null : v, page: null })}
          options={[{ value: "all", label: "Tous" }, { value: "active", label: "Actifs" }, { value: "inactive", label: "Inactifs" }]}
        />
        {user.role === "ADMIN" && <AgentFilter id="clients-agent" value={agentId ?? ""} onChange={(v) => set({ agent: v, page: null })} />}
        <div className="flex items-center gap-2 sm:ml-auto">
          <label htmlFor="page-size" className="text-[13px] text-ink-muted">Par page</label>
          <Select id="page-size" value={pageSize} onChange={(e) => set({ size: e.target.value === "10" ? null : e.target.value, page: null })} className="h-10 w-20">
            {PAGE_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
        </div>
      </div>

      {query.isPending ? (
        <SkeletonRows rows={8} />
      ) : query.isError && !outOfRange ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : data && data.results.length === 0 ? (
        filtered ? (
          <EmptyState
            icon={<Users className="size-6" />}
            title="Aucun résultat"
            description={params.get("q") ? `Aucun client ne correspond à « ${params.get("q")} » avec ces filtres.` : "Aucun client ne correspond à ces filtres."}
          />
        ) : (
          <EmptyState
            icon={<Users className="size-6" />}
            title="Aucun client pour l'instant"
            description="Enregistrez votre premier client ; son wallet sera ouvert automatiquement."
            action={<ButtonLink href="/dashboard/clients/new" size="sm">Créer un client</ButtonLink>}
          />
        )
      ) : data ? (
        <div className={cn("transition-opacity", query.isPlaceholderData && "opacity-60")}>
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-night/80 text-[11px] uppercase tracking-[0.12em] text-ink-muted">
                  <th scope="col" className="py-2.5 pr-4 font-medium">Client</th>
                  <th scope="col" className="py-2.5 pr-4 font-medium">Téléphone</th>
                  <th scope="col" className="py-2.5 pr-4 font-medium">Email</th>
                  <th scope="col" className="py-2.5 pr-4 font-medium">Statut</th>
                  {user.role === "ADMIN" && <th scope="col" className="py-2.5 pr-4 font-medium">Créé par</th>}
                  <th scope="col" className="py-2.5 pr-4 font-medium">Créé le</th>
                  <th scope="col" className="py-2.5 pr-4 font-medium">Wallet</th>
                  <th scope="col" className="w-10"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {data.results.map((c) => (
                  <tr key={c.id} className="border-b border-line hover:bg-paper">
                    <td className="py-3 pr-4">
                      <Link href={`/dashboard/clients/${c.id}`} className="flex items-center gap-3">
                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-mist font-display text-[11.5px] font-semibold text-night">{initials(c)}</span>
                        <span className="font-medium text-ink hover:text-graphite hover:underline">{fullName(c)}</span>
                      </Link>
                    </td>
                    <td className="py-3 pr-4 tabular">{c.phone_number}</td>
                    <td className="max-w-[200px] truncate py-3 pr-4 text-ink-muted">{c.email ?? "—"}</td>
                    <td className="py-3 pr-4"><StatusBadge active={c.is_active} /></td>
                    {user.role === "ADMIN" && <td className="py-3 pr-4"><AgentLabel agent={c.created_by} /></td>}
                    <td className="py-3 pr-4 whitespace-nowrap text-ink-muted">{formatDate(c.created_at)}</td>
                    <td className="py-3 pr-4">
                      <Link href={`/dashboard/clients/${c.id}#wallet`} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-graphite hover:underline">
                        <Wallet className="size-3.5" aria-hidden /> Consulter
                      </Link>
                    </td>
                    <td className="py-3"><RowActions client={c} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="divide-y divide-line border-y border-line lg:hidden">
            {data.results.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-3">
                <Link href={`/dashboard/clients/${c.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-mist font-display text-[12px] font-semibold text-night">{initials(c)}</span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-medium text-ink">{fullName(c)}</span>
                      {!c.is_active && <StatusBadge active={false} />}
                    </span>
                    <span className="block truncate text-[12.5px] text-ink-muted tabular">{c.phone_number} · {formatDate(c.created_at)}</span>
                  </span>
                </Link>
                <RowActions client={c} />
              </li>
            ))}
          </ul>

          <Pagination className="mt-5" page={page} pageSize={pageSize} count={data.count} onPageChange={(p) => set({ page: p === 1 ? null : p })} disabled={query.isFetching} />
        </div>
      ) : null}
    </div>
  );
}
