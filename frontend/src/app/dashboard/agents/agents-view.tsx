"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { UserPlus } from "lucide-react";

import { AccessSheet } from "@/components/agents/access-sheet";
import { CreateAgentForm } from "@/components/agents/agent-form";
import { RoleBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/overlay";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { Segmented } from "@/components/ui/segmented";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { breakable, cellLink, LinkRow, Table, Td, Th } from "@/components/ui/table";
import { useAgents, useCreateAgent } from "@/hooks/queries";
import { useDebounced } from "@/hooks/use-debounced";
import { useUrlState } from "@/hooks/use-url-state";
import { cn } from "@/lib/cn";
import { formatDate, relativeDay, ROLE_LABEL } from "@/lib/format";
import { useSession } from "@/providers/session-provider";
import type { Agent } from "@/types/api";

const PAGE_SIZE = 15;

export function AgentsView() {
  const me = useSession();
  const { params, set } = useUrlState();
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<{ agent: Agent; password: string } | null>(null);
  const create = useCreateAgent();

  const page = Math.max(1, Number(params.get("page")) || 1);
  const role = params.get("role") === "AGENT" ? "AGENT" : params.get("role") === "ADMIN" ? "ADMIN" : "ALL";
  const status = params.get("status") === "active" ? "active" : params.get("status") === "inactive" ? "inactive" : "all";
  const urlSearch = params.get("q") ?? "";
  const [search, setSearch] = useState(urlSearch);
  const debounced = useDebounced(search.trim(), 250);
  useEffect(() => {
    if (debounced !== urlSearch) set({ q: debounced || null, page: null });
    // Only the typed text drives the URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const agents = useAgents({
    page,
    page_size: PAGE_SIZE,
    search: urlSearch,
    role: role === "ALL" ? undefined : role,
    is_active: status === "all" ? undefined : status === "active",
  });

  const closeDialog = () => {
    setCreating(false);
    setCreated(null);
  };

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Agents" }]}
        title="Agents"
        description="Créez les comptes de votre équipe. Une personne qui part est désactivée, ses opérations restent à son nom."
        actions={
          <Button onClick={() => setCreating(true)}>
            <UserPlus className="size-4" aria-hidden /> Nouvel agent
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <SearchInput className="min-w-60 flex-1 max-md:basis-full" label="Rechercher un compte" placeholder="Nom ou email" value={search} onChange={setSearch} busy={!!search && agents.isPlaceholderData} />
        <Segmented
          label="Rôle"
          value={role}
          onChange={(v) => set({ role: v === "ALL" ? null : v, page: null })}
          options={[
            { value: "ALL", label: "Tous" },
            { value: "AGENT", label: "Agents" },
            { value: "ADMIN", label: "Administrateurs" },
          ]}
        />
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
      </div>

      <div className="border-t-2 border-ink">
        {agents.isPending ? (
          <SkeletonRows rows={8} />
        ) : agents.isError ? (
          <ErrorState className="mt-4" error={agents.error} onRetry={() => agents.refetch()} />
        ) : agents.data.results.length === 0 ? (
          <EmptyState
            title="Aucun compte ne correspond"
            description="Essayez un autre nom ou retirez un filtre."
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setSearch("");
                  set({ q: null, role: null, status: null, page: null });
                }}
              >
                Retirer les filtres
              </Button>
            }
          />
        ) : (
          <div className={cn("@container transition-opacity", agents.isPlaceholderData && "opacity-55")}>
            <div className="hidden md:block">
              <Table label="Comptes">
                <thead>
                  <tr>
                    <Th>Nom</Th>
                    <Th>Email</Th>
                    <Th>Rôle</Th>
                    <Th>Statut</Th>
                    <Th className="@max-[800px]:hidden">Dernière connexion</Th>
                    <Th className="@max-[860px]:hidden">Création</Th>
                  </tr>
                </thead>
                <tbody>
                  {agents.data.results.map((a) => (
                    <LinkRow key={a.id} href={`/dashboard/agents/${a.id}`}>
                      <Td>
                        <Link href={`/dashboard/agents/${a.id}`} className={cellLink}>
                          {a.full_name}
                        </Link>
                        {a.id === me.id && <span className="ml-2 text-ink-soft">vous</span>}
                      </Td>
                      <Td className={breakable}>{a.email}</Td>
                      <Td>
                        <RoleBadge role={a.role} />
                      </Td>
                      <Td>
                        <StatusBadge active={a.is_active} />
                      </Td>
                      <Td className="whitespace-nowrap @max-[800px]:hidden">{a.last_login ? relativeDay(a.last_login) : <span className="text-ink-soft">Jamais</span>}</Td>
                      <Td className="tabular whitespace-nowrap @max-[860px]:hidden">{formatDate(a.created_at)}</Td>
                    </LinkRow>
                  ))}
                </tbody>
              </Table>
            </div>
            <ul className="divide-y divide-line md:hidden">
              {agents.data.results.map((a) => (
                <li key={a.id}>
                  <Link href={`/dashboard/agents/${a.id}`} className="flex min-h-16 items-center justify-between gap-3 py-2.5 active:bg-canvas">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{a.full_name}</span>
                      <span className="block truncate text-[13px] text-ink-soft">{a.email}</span>
                    </span>
                    <span className="flex flex-col items-end gap-0.5 text-[13px]">
                      {ROLE_LABEL[a.role]}
                      {!a.is_active && <StatusBadge active={false} />}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        {agents.data && <Pagination page={page} pageSize={PAGE_SIZE} count={agents.data.count} disabled={agents.isPlaceholderData} onPageChange={(p) => set({ page: p === 1 ? null : p })} />}
      </div>

      <Dialog
        open={creating}
        onClose={closeDialog}
        title={created ? `Compte ${ROLE_LABEL[created.agent.role].toLowerCase()} créé` : "Nouvel agent"}
        description={created ? undefined : "La personne pourra se connecter et travailler dès la création du compte."}
      >
        {created ? (
          <AccessSheet agent={created.agent} password={created.password} onDone={closeDialog} />
        ) : (
          <CreateAgentForm onCancel={closeDialog} onSubmit={async (values) => setCreated({ agent: await create.mutateAsync(values), password: values.password })} />
        )}
      </Dialog>
    </>
  );
}
