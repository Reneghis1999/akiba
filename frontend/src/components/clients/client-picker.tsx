"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";

import { StatusBadge } from "@/components/ui/badge";
import { SearchInput } from "@/components/ui/search-input";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useClients } from "@/hooks/queries";
import { useDebounced } from "@/hooks/use-debounced";
import { cn } from "@/lib/cn";
import { fullName, initials } from "@/lib/format";
import type { Client } from "@/types/api";

/** Server-side client search (name, phone, email, ID number) with selectable results. */
export function ClientPicker({ onSelect, autoFocus, className }: { onSelect: (c: Client) => void; autoFocus?: boolean; className?: string }) {
  const [search, setSearch] = useState("");
  const debounced = useDebounced(search.trim(), 250);
  const clients = useClients({ page: 1, search: debounced, pageSize: 8 });

  return (
    <div className={className}>
      <SearchInput label="Rechercher le client" value={search} onChange={setSearch} placeholder="Nom, prénom ou téléphone" autoFocus={autoFocus} />
      <div className="mt-3">
        {clients.isPending ? (
          <SkeletonRows rows={4} />
        ) : clients.isError ? (
          <ErrorState error={clients.error} onRetry={() => clients.refetch()} compact />
        ) : clients.data.results.length === 0 ? (
          <EmptyState title={debounced ? "Aucun client trouvé" : "Aucun client enregistré"} description={debounced ? `Rien ne correspond à « ${debounced} ».` : undefined} />
        ) : (
          <ul className={cn("divide-y divide-line border-y border-line", clients.isPlaceholderData && "opacity-60")}>
            {clients.data.results.map((c) => (
              <li key={c.id}>
                <button onClick={() => onSelect(c)} className="flex w-full items-center gap-3 px-1 py-3 text-left hover:bg-warm-white focus-visible:bg-warm-white">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sand font-display text-[12px] font-bold text-prune-deep">{initials(c)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">{fullName(c)}</span>
                    <span className="block truncate text-[12.5px] text-ink-muted tabular">{c.phone_number}</span>
                  </span>
                  {!c.is_active && <StatusBadge active={false} />}
                  <ChevronRight className="size-4 text-ink-muted" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        {clients.data && clients.data.count > clients.data.results.length && (
          <p className="mt-2 text-[12px] text-ink-muted">{clients.data.count} résultats — affinez la recherche pour trouver le client.</p>
        )}
      </div>
    </div>
  );
}
