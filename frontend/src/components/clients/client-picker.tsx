"use client";

import { useEffect, useId, useRef, useState } from "react";

import { StatusBadge } from "@/components/ui/badge";
import { SearchInput } from "@/components/ui/search-input";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useClients } from "@/hooks/queries";
import { useDebounced } from "@/hooks/use-debounced";
import { cn } from "@/lib/cn";
import { formatPhone } from "@/lib/format";
import { formatAmount } from "@/lib/money";
import { plural } from "@/lib/plural";
import type { Client } from "@/types/api";

/**
 * Client search with keyboard selection (arrows, Enter). Shows the most recent
 * clients before anything is typed, so the list is never empty for no reason.
 */
export function ClientPicker({
  onSelect,
  selectedId,
  autoFocus,
  inputRef,
  suggested,
  className,
  listClassName,
}: {
  onSelect: (c: Client) => void;
  selectedId?: string;
  autoFocus?: boolean;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  /** Clients shown first while the field is empty (recently served). */
  suggested?: Client[];
  className?: string;
  listClassName?: string;
}) {
  const listId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState("");
  const [active, setActive] = useState(-1);
  const text = search.trim();
  const debounced = useDebounced(text, 200);
  const clients = useClients({ page: 1, search: debounced, page_size: 12 });
  const waiting = text !== debounced || clients.isPlaceholderData;

  const first = text ? [] : (suggested ?? []);
  const results = (clients.data?.results ?? []).filter((c) => !first.some((s) => s.id === c.id));
  const rows = [...first, ...results];

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  return (
    <div className={className}>
      <SearchInput
        ref={inputRef}
        label="Nom ou téléphone du client"
        placeholder="Nom ou téléphone"
        value={search}
        busy={!!text && waiting}
        autoFocus={autoFocus}
        inputClassName="h-12 text-[16px]"
        role="combobox"
        aria-expanded="true"
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 && rows[active] ? `${listId}-${active}` : undefined}
        onChange={(v) => {
          setSearch(v);
          setActive(v.trim() ? 0 : -1);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(rows.length - 1, a + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(0, a - 1));
          } else if (e.key === "Enter") {
            e.preventDefault();
            const chosen = rows[active];
            if (chosen && !waiting) onSelect(chosen);
          }
        }}
      />
      {clients.isPending ? (
        <SkeletonRows rows={6} className="mt-2" />
      ) : clients.isError ? (
        <ErrorState className="mt-3" error={clients.error} onRetry={() => clients.refetch()} compact />
      ) : rows.length === 0 ? (
        <EmptyState
          className="px-1"
          title={text ? "Aucun client trouvé" : "Aucun client enregistré"}
          description={text ? `Rien ne correspond à « ${debounced} ». Essayez le nom seul ou les derniers chiffres du téléphone.` : "Créez une première fiche pour commencer."}
        />
      ) : (
        <div ref={listRef} id={listId} role="listbox" aria-label="Clients" className={cn("scroll-thin mt-2 overflow-y-auto", waiting && "opacity-60", listClassName)}>
          {rows.map((c, i) => (
            <div key={c.id}>
              {!text && first.length > 0 && (i === 0 || i === first.length) && <p className="px-3 pt-2 pb-1 text-[13px] text-ink-soft">{i === 0 ? "Servis récemment" : "Derniers inscrits"}</p>}
              <div
                id={`${listId}-${i}`}
                role="option"
                aria-selected={c.id === selectedId}
                data-index={i}
                onClick={() => onSelect(c)}
                className={cn(
                  "flex min-h-13 items-center gap-3 rounded-control px-3 py-1.5",
                  c.id === selectedId ? "bg-royal text-paper" : i === active ? "bg-royal-wash" : "hover:bg-muted",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{c.full_name}</span>
                  <span className={cn("tabular block text-[13px]", c.id === selectedId ? "text-sky" : "text-ink-soft")}>{formatPhone(c.phone_number)}</span>
                </span>
                {c.is_active ? <span className="tabular text-[13px] font-medium">{formatAmount(c.wallet.balance)}</span> : <StatusBadge active={false} className={c.id === selectedId ? "text-sky" : ""} />}
              </div>
            </div>
          ))}
        </div>
      )}
      {text && clients.data && clients.data.count > clients.data.results.length && (
        <p className="mt-2 px-3 text-[13px] text-ink-soft">{plural(clients.data.count, "client")} correspondent. Précisez la recherche.</p>
      )}
    </div>
  );
}
