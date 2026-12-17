"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { Eye, MoreHorizontal, Power, ShieldUser, UserPlus } from "lucide-react";

import { AgentForm } from "@/components/agents/agent-form";
import { ToggleAgentDialog } from "@/components/agents/toggle-agent-dialog";
import { RoleGate } from "@/components/layout/role-gate";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Menu, menuItemClass } from "@/components/ui/menu";
import { Drawer } from "@/components/ui/overlay";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { Segmented } from "@/components/ui/segmented";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { useAgents, useCreateAgent } from "@/hooks/queries";
import { useDebounced } from "@/hooks/use-debounced";
import { cn } from "@/lib/cn";
import { formatDate, initials, relativeDay, ROLE_LABEL } from "@/lib/format";
import { useSession } from "@/providers/session-provider";
import type { Agent, UserRole } from "@/types/api";

function RowActions({ agent, onToggle, self }: { agent: Agent; onToggle: () => void; self: boolean }) {
  return (
    <Menu
      label={`Actions pour ${agent.full_name}`}
      trigger={({ toggle, open, id }) => (
        <button onClick={toggle} aria-expanded={open} aria-controls={id} aria-haspopup="menu" className="rounded p-1.5 text-ink-muted hover:bg-mist hover:text-ink" aria-label={`Actions pour ${agent.full_name}`}>
          <MoreHorizontal className="size-4" />
        </button>
      )}
    >
      {(close) => (
        <>
          <Link role="menuitem" href={`/dashboard/agents/${agent.id}`} onClick={close} className={menuItemClass}><Eye className="size-4 text-ink-muted" />Fiche et activité</Link>
          {!self && (
            <button role="menuitem" onClick={() => { close(); onToggle(); }} className={cn(menuItemClass, agent.is_active && "text-danger")}>
              <Power className="size-4" />{agent.is_active ? "Désactiver" : "Réactiver"}
            </button>
          )}
        </>
      )}
    </Menu>
  );
}

function AgentsAdmin() {
  const me = useSession();
  const { notify } = useToast();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [role, setRole] = useState<UserRole | "ALL">("ALL");
  const [status, setStatus] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [creating, setCreating] = useState(false);
  const [toggle, setToggle] = useState<Agent | null>(null);
  const debounced = useDebounced(search.trim(), 300);
  const create = useCreateAgent();

  const list = useAgents({
    page,
    search: debounced,
    role: role === "ALL" ? undefined : role,
    is_active: status === "ALL" ? undefined : status === "ACTIVE",
  });

  return (
    <div>
      <PageHeader
        index="07 — Administration"
        title="Agents"
        description="Comptes des opérateurs AKIBA. Aucun compte n'est supprimé : un agent qui quitte l'activité est désactivé et son historique reste consultable."
        actions={<Button onClick={() => setCreating(true)}><UserPlus className="size-4" aria-hidden />Nouvel agent</Button>}
      />

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchInput label="Rechercher un compte" value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Nom ou email" className="lg:max-w-sm lg:flex-1" />
        <Segmented label="Rôle" value={role} onChange={(v) => { setRole(v); setPage(1); }} options={[{ value: "ALL", label: "Tous" }, { value: "AGENT", label: "Agents" }, { value: "ADMIN", label: "Administrateurs" }]} />
        <Segmented label="Statut" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: "ALL", label: "Tous" }, { value: "ACTIVE", label: "Actifs" }, { value: "INACTIVE", label: "Inactifs" }]} />
      </div>

      {list.isPending ? (
        <SkeletonRows rows={6} />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : list.data.results.length === 0 ? (
        <EmptyState icon={<ShieldUser className="size-6" />} title="Aucun compte" description="Aucun compte ne correspond à ces critères." />
      ) : (
        <div className={cn("transition-opacity", list.isPlaceholderData && "opacity-60")}>
          <table className="hidden w-full text-left text-sm md:table">
            <thead>
              <tr className="border-b border-night text-[11px] uppercase tracking-[0.12em] text-ink-muted">
                <th scope="col" className="py-2.5 pr-4 font-medium">Compte</th>
                <th scope="col" className="py-2.5 pr-4 font-medium">Rôle</th>
                <th scope="col" className="py-2.5 pr-4 font-medium">Statut</th>
                <th scope="col" className="py-2.5 pr-4 font-medium">Dernière connexion</th>
                <th scope="col" className="py-2.5 pr-4 font-medium">Créé le</th>
                <th scope="col" className="w-10"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {list.data.results.map((a) => (
                <tr key={a.id} className={cn("border-b border-line hover:bg-paper", !a.is_active && "text-ink-muted")}>
                  <td className="py-3 pr-4">
                    <Link href={`/dashboard/agents/${a.id}`} className="flex items-center gap-3">
                      <span className={cn("grid size-8 shrink-0 place-items-center rounded-full font-display text-[11.5px] font-semibold", a.is_active ? "bg-night text-paper" : "bg-mist text-ink-muted")}>{initials(a)}</span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-ink hover:underline">{a.full_name}{a.id === me.id && <span className="ml-2 text-[12px] font-normal text-ink-muted">(vous)</span>}</span>
                        <span className="block truncate text-[12.5px] text-ink-muted">{a.email}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="py-3 pr-4"><Badge tone={a.role === "ADMIN" ? "graphite" : "neutral"}>{ROLE_LABEL[a.role]}</Badge></td>
                  <td className="py-3 pr-4"><StatusBadge active={a.is_active} /></td>
                  <td className="py-3 pr-4 text-[13px] text-ink-muted">{a.last_login ? relativeDay(a.last_login) : "Jamais"}</td>
                  <td className="py-3 pr-4 text-[13px] text-ink-muted">{formatDate(a.created_at)}</td>
                  <td className="py-3"><RowActions agent={a} self={a.id === me.id} onToggle={() => setToggle(a)} /></td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="divide-y divide-line border-y border-line md:hidden">
            {list.data.results.map((a) => (
              <li key={a.id} className="flex items-center gap-3 py-3">
                <Link href={`/dashboard/agents/${a.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-full font-display text-[12px] font-semibold", a.is_active ? "bg-night text-paper" : "bg-mist text-ink-muted")}>{initials(a)}</span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2"><span className="truncate font-medium text-ink">{a.full_name}</span>{!a.is_active && <StatusBadge active={false} />}</span>
                    <span className="block truncate text-[12.5px] text-ink-muted">{ROLE_LABEL[a.role]} · {a.email}</span>
                  </span>
                </Link>
                <RowActions agent={a} self={a.id === me.id} onToggle={() => setToggle(a)} />
              </li>
            ))}
          </ul>
          <Pagination className="mt-5" page={page} pageSize={10} count={list.data.count} onPageChange={setPage} disabled={list.isFetching} />
        </div>
      )}

      <Drawer open={creating} onClose={() => setCreating(false)} title="Nouvel agent" description="Le compte peut se connecter immédiatement avec l'email et le mot de passe définis ici.">
        <AgentForm
          onCancel={() => setCreating(false)}
          onSubmit={async (v) => {
            const agent = await create.mutateAsync(v);
            notify({ tone: "success", title: "Compte créé", description: `${agent.full_name} · ${ROLE_LABEL[agent.role]}` });
            setCreating(false);
          }}
        />
      </Drawer>

      <ToggleAgentDialog agent={toggle} onClose={() => setToggle(null)} />
    </div>
  );
}

export default function AgentsPage() {
  return (
    <RoleGate roles={["ADMIN"]}>
      <Suspense fallback={<SkeletonRows rows={6} />}>
        <AgentsAdmin />
      </Suspense>
    </RoleGate>
  );
}
