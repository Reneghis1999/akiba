"use client";

import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PlugZap, ShieldUser, UserPlus } from "lucide-react";

import { AgentForm } from "@/components/agents/agent-form";
import { RoleGate } from "@/components/layout/role-gate";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataList } from "@/components/ui/data-list";
import { Dialog, Drawer } from "@/components/ui/overlay";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { useDebounced } from "@/hooks/use-debounced";
import { isApiError } from "@/lib/api-error";
import { formatDate, formatDateTime, fullName, initials, ROLE_LABEL } from "@/lib/format";
import { createAgent, listAgents, setAgentActive } from "@/lib/users";
import { useSession } from "@/providers/session-provider";
import type { Agent } from "@/types/api";

const CONTRACT: [string, string, string][] = [
  ["GET", "/api/v1/users/?search=&page=", "Liste paginée des comptes (ADMIN)"],
  ["POST", "/api/v1/users/", "Création : first_name, last_name, email, password, role"],
  ["GET", "/api/v1/users/{id}/", "Détail d'un compte"],
  ["PATCH", "/api/v1/users/{id}/", "Activation / désactivation : { is_active }"],
  ["GET", "/api/v1/transactions/?performed_by={id}", "Activité d'un agent (filtre à ajouter)"],
];

function MissingEndpoints() {
  return (
    <div className="rounded-[10px] border border-line bg-warm-white p-6">
      <div className="flex items-start gap-3">
        <PlugZap className="mt-0.5 size-5 shrink-0 text-signal" aria-hidden />
        <div>
          <h2 className="text-lg font-semibold text-ink">Module prêt, endpoints backend manquants</h2>
          <p className="mt-1 max-w-2xl text-[14px] leading-relaxed text-ink-muted">
            Le backend n&apos;expose aucune route de gestion des utilisateurs. L&apos;écran est raccordé au contrat ci-dessous et s&apos;activera dès sa mise en place.
            Aucune donnée n&apos;est simulée.
          </p>
        </div>
      </div>
      <table className="mt-5 w-full text-left text-[13px]">
        <thead>
          <tr className="border-b border-prune-deep/80 text-[11px] uppercase tracking-[0.12em] text-ink-muted">
            <th scope="col" className="py-2 pr-4 font-medium">Méthode</th>
            <th scope="col" className="py-2 pr-4 font-medium">Route</th>
            <th scope="col" className="py-2 font-medium">Usage</th>
          </tr>
        </thead>
        <tbody>
          {CONTRACT.map(([m, r, u]) => (
            <tr key={r + m} className="border-b border-line">
              <td className="py-2 pr-4"><Badge tone={m === "GET" ? "info" : "prune"}>{m}</Badge></td>
              <td className="py-2 pr-4 font-mono text-[12px] text-prune">{r}</td>
              <td className="py-2 text-ink-muted">{u}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AgentsAdmin() {
  const me = useSession();
  const qc = useQueryClient();
  const { notify } = useToast();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [detail, setDetail] = useState<Agent | null>(null);
  const [toggle, setToggle] = useState<Agent | null>(null);
  const debounced = useDebounced(search.trim(), 300);

  const list = useQuery({
    queryKey: ["agents", { page, search: debounced }],
    queryFn: () => listAgents({ page, search: debounced }),
    placeholderData: keepPreviousData,
  });

  const toggleMutation = useMutation({
    mutationFn: (a: Agent) => setAgentActive(a.id, !a.is_active),
    onSuccess: (a) => {
      void qc.invalidateQueries({ queryKey: ["agents"] });
      setDetail((d) => (d?.id === a.id ? a : d));
      notify({ tone: "success", title: a.is_active ? "Compte activé" : "Compte désactivé", description: fullName(a) });
      setToggle(null);
    },
    onError: (e) => notify({ tone: "error", title: "Action refusée", description: e instanceof Error ? e.message : undefined }),
  });

  const unavailable = isApiError(list.error) && list.error.code === "endpoint_unavailable";

  return (
    <div>
      <PageHeader
        index="07 — Administration"
        title="Agents"
        description="Comptes des agents et administrateurs AKIBA."
        actions={<Button onClick={() => setCreating(true)} disabled={unavailable}><UserPlus className="size-4" aria-hidden />Nouvel agent</Button>}
      />

      {unavailable ? (
        <MissingEndpoints />
      ) : (
        <>
          <SearchInput label="Rechercher un agent" value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Nom ou email" className="mb-5 max-w-md" />
          {list.isPending ? (
            <SkeletonRows rows={6} />
          ) : list.isError ? (
            <ErrorState error={list.error} onRetry={() => list.refetch()} />
          ) : list.data.results.length === 0 ? (
            <EmptyState icon={<ShieldUser className="size-6" />} title="Aucun compte" />
          ) : (
            <>
              <ul className="divide-y divide-line border-y border-line">
                {list.data.results.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-3 py-3">
                    <button onClick={() => setDetail(a)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                      <span className="grid size-9 place-items-center rounded-full bg-sand font-display text-[12px] font-bold text-prune-deep">{initials(a)}</span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-ink hover:underline">{fullName(a)}</span>
                        <span className="block truncate text-[12.5px] text-ink-muted">{a.email}</span>
                      </span>
                    </button>
                    <Badge tone={a.role === "ADMIN" ? "signal" : "neutral"}>{ROLE_LABEL[a.role]}</Badge>
                    <StatusBadge active={a.is_active} />
                    <span className="hidden w-28 text-[12.5px] text-ink-muted sm:block">{formatDate(a.created_at)}</span>
                    <Button variant={a.is_active ? "danger" : "outline"} size="sm" disabled={a.id === me.id} onClick={() => setToggle(a)}>
                      {a.is_active ? "Désactiver" : "Activer"}
                    </Button>
                  </li>
                ))}
              </ul>
              <Pagination className="mt-4" page={page} pageSize={10} count={list.data.count} onPageChange={setPage} disabled={list.isFetching} />
            </>
          )}
        </>
      )}

      <Drawer open={creating} onClose={() => setCreating(false)} title="Nouvel agent" description="Création d'un compte AKIBA.">
        <AgentForm
          onCancel={() => setCreating(false)}
          onSubmit={async (v) => {
            const a = await createAgent(v);
            void qc.invalidateQueries({ queryKey: ["agents"] });
            notify({ tone: "success", title: "Compte créé", description: fullName(a) });
            setCreating(false);
          }}
        />
      </Drawer>

      <Drawer open={!!detail} onClose={() => setDetail(null)} title={detail ? fullName(detail) : ""} description={detail?.email}>
        {detail && (
          <div className="p-5">
            <DataList
              items={[
                { label: "Rôle", value: ROLE_LABEL[detail.role] },
                { label: "Statut", value: <StatusBadge active={detail.is_active} /> },
                { label: "Identifiant", value: detail.id, mono: true },
                { label: "Créé le", value: formatDateTime(detail.created_at) },
                { label: "Mis à jour", value: formatDateTime(detail.updated_at) },
              ]}
            />
            <p className="mt-6 text-[12.5px] leading-relaxed text-ink-muted">
              Activité : le journal des opérations par agent nécessite le filtre <code className="font-mono">performed_by</code> sur <code className="font-mono">/api/v1/transactions/</code>.
            </p>
          </div>
        )}
      </Drawer>

      <Dialog
        open={!!toggle}
        onClose={() => setToggle(null)}
        dismissible={!toggleMutation.isPending}
        title={toggle?.is_active ? "Désactiver ce compte ?" : "Activer ce compte ?"}
        description={toggle ? `${fullName(toggle)} · ${toggle.email}` : undefined}
        footer={
          <>
            <Button variant="ghost" onClick={() => setToggle(null)} disabled={toggleMutation.isPending}>Annuler</Button>
            <Button variant={toggle?.is_active ? "primary" : "prune"} loading={toggleMutation.isPending} onClick={() => toggle && toggleMutation.mutate(toggle)}>
              Confirmer
            </Button>
          </>
        }
      >
        <p className="text-[14px] leading-relaxed text-ink">
          {toggle?.is_active
            ? "L'agent ne pourra plus se connecter. Ses clients et son historique sont conservés."
            : "L'agent pourra de nouveau se connecter à AKIBA."}
        </p>
      </Dialog>
    </div>
  );
}

export default function AgentsPage() {
  return (
    <RoleGate roles={["ADMIN"]}>
      <AgentsAdmin />
    </RoleGate>
  );
}
