"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowLeft, ArrowRightLeft, ArrowUpRight, UserPlus } from "lucide-react";

import { ClientPicker } from "@/components/clients/client-picker";
import { InactiveClientNotice, OperationFlow } from "@/components/transactions/operation-flow";
import { TransactionTable } from "@/components/transactions/transaction-table";
import { Figure } from "@/components/ui/amount";
import { StatusBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { PageHeader, Panel, textLink } from "@/components/ui/page-header";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useClient, useClientsById, useTransactions, useWallet } from "@/hooks/queries";
import { useUrlState } from "@/hooks/use-url-state";
import { cn } from "@/lib/cn";
import { formatPhone } from "@/lib/format";
import { getRecentServerSnapshot, getRecentSnapshot, pushRecent, subscribeRecent } from "@/lib/recent-clients";
import type { Client, OperationType } from "@/types/api";

const RECENT_SHOWN = 4;

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return !!el?.closest("input,textarea,select,[contenteditable]");
}

function Key({ children, className }: { children: React.ReactNode; className?: string }) {
  return <kbd className={cn("inline-grid h-6 min-w-6 place-items-center rounded-control border border-control px-1.5 font-sans text-[13px] font-medium", className)}>{children}</kbd>;
}

const KEYS: Record<string, OperationType | undefined> = { d: "DEPOSIT", r: "WITHDRAWAL", t: "TRANSFER_OUT" };
const SHORTCUTS: [string, string][] = [
  ["/", "Chercher un client"],
  ["D", "Ouvrir un dépôt"],
  ["R", "Ouvrir un retrait"],
  ["T", "Ouvrir un transfert"],
  ["Entrée", "Vérifier, puis confirmer"],
  ["Échap", "Abandonner la saisie"],
  ["N", "Client suivant"],
];

function Workspace({ client, operation, onOperation, onLeave }: { client: Client; operation: OperationType | null; onOperation: (t: OperationType | null) => void; onLeave: () => void }) {
  const wallet = useWallet(client.id);
  const history = useTransactions({ client: client.id, page: 1, page_size: 5 });

  return (
    <div className="@container">
      <button type="button" onClick={onLeave} className={cn(textLink, "mb-3 inline-flex h-11 items-center gap-1 lg:hidden")}>
        <ArrowLeft className="size-4" aria-hidden /> Changer de client
      </button>

      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-y-2 border-ink py-4">
        <div className="min-w-0">
          <h2 className="flex flex-wrap items-center gap-x-3 text-[24px] leading-tight font-semibold md:text-[28px]">
            {client.full_name}
            {!client.is_active && <StatusBadge active={false} />}
          </h2>
          <p className="tabular mt-1 text-ink-soft">
            {formatPhone(client.phone_number)}
            <Link href={`/dashboard/clients/${client.id}`} className={cn(textLink, "ml-3")}>
              Fiche complète
            </Link>
          </p>
        </div>
        <div className="@min-[560px]:text-right">
          <p className="text-[13px] text-ink-soft">Solde du wallet</p>
          {wallet.data ? <Figure value={wallet.data.balance} className="text-[32px] leading-tight md:text-[44px]" /> : wallet.isError ? <p className="text-danger">Solde indisponible</p> : <Skeleton className="mt-1 h-10 w-48" />}
        </div>
      </div>

      <div className="mt-5">
        {!client.is_active ? (
          <InactiveClientNotice />
        ) : operation ? (
          <OperationFlow
            key={`${client.id}-${operation}`}
            client={client}
            initialType={operation}
            onCancel={() => onOperation(null)}
            onNext={{ label: "Client suivant", run: onLeave }}
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 @min-[640px]:grid-cols-3">
            <Button size="lg" className="h-20 justify-start px-4 text-[20px] sm:px-5" onClick={() => onOperation("DEPOSIT")} aria-keyshortcuts="D">
              <ArrowDownLeft className="size-6" aria-hidden /> Dépôt <Key className="ml-auto border-white/50 max-lg:hidden">D</Key>
            </Button>
            <Button size="lg" variant="withdrawal" className="h-20 justify-start px-4 text-[20px] sm:px-5" onClick={() => onOperation("WITHDRAWAL")} aria-keyshortcuts="R">
              <ArrowUpRight className="size-6" aria-hidden /> Retrait <Key className="ml-auto border-white/50 max-lg:hidden">R</Key>
            </Button>
            <Button size="lg" variant="transfer" className="h-20 justify-start px-4 text-[20px] max-sm:h-14 sm:px-5 @max-[640px]:col-span-2" onClick={() => onOperation("TRANSFER_OUT")} aria-keyshortcuts="T">
              <ArrowRightLeft className="size-6" aria-hidden /> Transfert <Key className="ml-auto border-white/50 max-lg:hidden">T</Key>
            </Button>
          </div>
        )}
      </div>

      <Panel
        className="mt-8"
        title="Dernières opérations"
        aside={
          <Link href={`/dashboard/transactions?client=${client.id}`} className={textLink}>
            Tout l&apos;historique
          </Link>
        }
      >
        {history.isPending ? (
          <SkeletonRows rows={3} />
        ) : history.isError ? (
          <ErrorState className="mt-4" compact error={history.error} onRetry={() => history.refetch()} />
        ) : history.data.results.length === 0 ? (
          <EmptyState title="Aucune opération" description="Le premier dépôt apparaîtra ici." />
        ) : (
          <TransactionTable rows={history.data.results} showClient={false} showReference={false} dimmed={history.isPlaceholderData} />
        )}
      </Panel>
    </div>
  );
}

/** Counter mode: one screen, one client at a time, everything reachable from the keyboard. */
export function ExpressView() {
  const { params, set } = useUrlState();
  const clientId = params.get("client") ?? undefined;
  const selected = useClient(clientId);
  const searchRef = useRef<HTMLInputElement>(null);
  const [operation, setOperation] = useState<OperationType | null>(null);

  const recent = useSyncExternalStore(subscribeRecent, getRecentSnapshot, getRecentServerSnapshot);
  const recentIds = recent.slice(0, RECENT_SHOWN).map((r) => r.id);
  const known = useClientsById(recentIds);
  const suggested = useMemo(() => recentIds.map((id) => known.get(id)?.client).filter((c): c is Client => !!c), [recentIds, known]);

  const choose = useCallback(
    (c: Client) => {
      setOperation(null);
      set({ client: c.id });
      (document.activeElement as HTMLElement | null)?.blur();
    },
    [set],
  );

  const leave = useCallback(() => {
    setOperation(null);
    set({ client: null });
    requestAnimationFrame(() => searchRef.current?.focus());
  }, [set]);

  const loadedId = selected.data?.id;
  useEffect(() => {
    if (loadedId) pushRecent(loadedId);
  }, [loadedId]);

  const canOperate = !!selected.data?.is_active;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector("[aria-modal='true']")) return;
      // While an operation is being recorded, or its outcome is unknown, no key may hide it.
      if (document.querySelector("[data-operation-locked]")) return;
      if (e.key === "Escape" && operation) return setOperation(null);
      if (isTyping(e.target)) return;
      const k = e.key.toLowerCase();
      if (k === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (k === "n" && clientId) {
        e.preventDefault();
        leave();
      } else if (KEYS[k] && canOperate && !operation) {
        e.preventDefault();
        setOperation(KEYS[k]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canOperate, clientId, leave, operation]);

  return (
    <>
      <PageHeader
        title="Express"
        crumbs={[{ label: "Express" }]}
        className={cn(clientId && "max-lg:hidden")}
        actions={
          <ButtonLink href="/dashboard/clients/new" variant="outline">
            <UserPlus className="size-4" aria-hidden /> Nouveau client
          </ButtonLink>
        }
      />
      <div className="grid gap-8 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)] xl:gap-10">
        <aside className={cn("lg:sticky lg:top-8 lg:self-start", clientId && "max-lg:hidden")}>
          <ClientPicker inputRef={searchRef} autoFocus={!clientId} onSelect={choose} selectedId={clientId} suggested={suggested} listClassName="lg:max-h-[calc(100dvh-200px)]" />
        </aside>

        <div className={cn("min-w-0", !clientId && "max-lg:hidden")}>
          {!clientId ? (
            <div className="border-t-2 border-ink pt-5">
              <h2 className="text-[20px] font-semibold">Choisissez un client</h2>
              <p className="mt-1 max-w-md text-ink-soft">Son solde, ses dernières opérations et les boutons d&apos;opération s&apos;affichent ici.</p>
              <dl className="mt-6 grid max-w-md grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2.5">
                {SHORTCUTS.map(([k, label]) => (
                  <div key={k} className="contents">
                    <dt className="justify-self-start">
                      <Key>{k}</Key>
                    </dt>
                    <dd>{label}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : selected.isPending ? (
            <div role="status" aria-label="Chargement du client">
              <Skeleton className="h-9 w-72" />
              <Skeleton className="mt-6 h-20 w-full" />
              <Skeleton className="mt-6 h-60 w-full" />
            </div>
          ) : selected.isError ? (
            <div className="flex flex-col items-start gap-3">
              <ErrorState error={selected.error} onRetry={() => selected.refetch()} className="w-full" />
              <Button variant="outline" onClick={leave}>
                Choisir un autre client
              </Button>
            </div>
          ) : (
            <Workspace client={selected.data} operation={operation} onOperation={setOperation} onLeave={leave} />
          )}
        </div>
      </div>
    </>
  );
}
