"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDownLeft, ArrowUpRight, CornerDownLeft, FilePlus2, Loader2, Search, UserPlus, Zap } from "lucide-react";

import { useClients } from "@/hooks/queries";
import { useDebounced } from "@/hooks/use-debounced";
import { cn } from "@/lib/cn";
import { fullName, initials } from "@/lib/format";
import { isApiError } from "@/lib/api-error";

type Item =
  | { kind: "client"; id: string; title: string; subtitle: string; badge: string; inactive: boolean }
  | { kind: "action"; id: string; title: string; subtitle: string; href: string; icon: typeof Zap };

const ACTIONS: Extract<Item, { kind: "action" }>[] = [
  { kind: "action", id: "express", title: "Ouvrir AKIBA Express", subtitle: "Mode opérateur", href: "/dashboard/express", icon: Zap },
  { kind: "action", id: "deposit", title: "Nouveau dépôt", subtitle: "Parcours guidé", href: "/dashboard/transactions/new?type=DEPOSIT", icon: ArrowDownLeft },
  { kind: "action", id: "withdrawal", title: "Nouveau retrait", subtitle: "Parcours guidé", href: "/dashboard/transactions/new?type=WITHDRAWAL", icon: ArrowUpRight },
  { kind: "action", id: "client", title: "Nouveau client", subtitle: "Création + wallet", href: "/dashboard/clients/new", icon: UserPlus },
  { kind: "action", id: "docs", title: "Documents", subtitle: "Reçus et relevés", href: "/dashboard/receipts", icon: FilePlus2 },
];

/** Ctrl/⌘ + K — search clients by name or phone, or jump to an action. */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (typeof document === "undefined") return null;
  return createPortal(<AnimatePresence>{open && <PaletteBody onClose={onClose} />}</AnimatePresence>, document.body);
}

function PaletteBody({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const debounced = useDebounced(query.trim(), 250);
  const searching = debounced.length >= 2;

  const clients = useClients({ page: 1, search: debounced, pageSize: 8 }, searching);

  const items: Item[] = useMemo(() => {
    const clientItems: Item[] = searching
      ? (clients.data?.results ?? []).map((c) => ({
          kind: "client",
          id: c.id,
          title: fullName(c),
          subtitle: c.phone_number,
          badge: initials(c),
          inactive: !c.is_active,
        }))
      : [];
    const q = query.trim().toLowerCase();
    const actions = q ? ACTIONS.filter((a) => a.title.toLowerCase().includes(q)) : ACTIONS;
    return [...clientItems, ...actions];
  }, [clients.data, searching, query]);

  useEffect(() => {
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      cancelAnimationFrame(id);
      document.body.style.overflow = overflow;
    };
  }, []);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const choose = (item: Item | undefined) => {
    if (!item) return;
    onClose();
    router.push(item.kind === "client" ? `/dashboard/express?client=${item.id}` : item.href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(items.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(items[active]);
    } else if (e.key === "Escape") {
      onClose();
    }
  };

  const firstActionIndex = items.findIndex((i) => i.kind === "action");

  return (
        <div className="fixed inset-0 z-[85] flex items-start justify-center px-3 pt-[12vh]">
          <motion.div className="absolute inset-0 bg-prune-deep/55" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Recherche rapide"
            className="relative w-full max-w-[620px] overflow-hidden rounded-[10px] bg-warm-white shadow-[0_24px_60px_-24px_rgba(48,32,42,0.6)]"
            initial={{ opacity: 0, y: -10, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            onKeyDown={onKeyDown}
          >
            <div className="flex items-center gap-3 border-b border-line px-4">
              {clients.isFetching ? <Loader2 className="size-[18px] animate-spin text-prune" aria-hidden /> : <Search className="size-[18px] text-prune" aria-hidden />}
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                placeholder="Nom, prénom ou téléphone du client…"
                className="h-14 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink-muted/70"
                role="combobox"
                aria-expanded="true"
                aria-controls="palette-results"
                aria-activedescendant={items[active] ? `palette-${items[active].kind}-${items[active].id}` : undefined}
                aria-autocomplete="list"
              />
              <kbd className="hidden rounded border border-line bg-sand-light px-1.5 py-px font-mono text-[10.5px] text-ink-muted sm:block">Échap</kbd>
            </div>

            <ul id="palette-results" ref={listRef} role="listbox" className="scrollbar-thin max-h-[52vh] overflow-y-auto py-2">
              {searching && clients.isError && (
                <li className="px-4 py-3 text-sm text-danger">
                  {isApiError(clients.error) ? clients.error.message : "Recherche impossible."}
                </li>
              )}
              {searching && !clients.isFetching && !clients.isError && clients.data?.results.length === 0 && (
                <li className="px-4 py-3 text-sm text-ink-muted">Aucun client pour « {debounced} ».</li>
              )}
              {!searching && query.trim().length === 1 && <li className="px-4 py-2 text-[13px] text-ink-muted">Saisissez au moins 2 caractères.</li>}
              {items.map((item, index) => (
                <li key={`${item.kind}-${item.id}`}>
                  {index === 0 && item.kind === "client" && <p className="px-4 pt-1 pb-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">Clients</p>}
                  {index === firstActionIndex && <p className="px-4 pt-2 pb-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">Actions</p>}
                  <div
                    id={`palette-${item.kind}-${item.id}`}
                    role="option"
                    aria-selected={index === active}
                    data-index={index}
                    onMouseMove={() => setActive(index)}
                    onClick={() => choose(item)}
                    className={cn("mx-2 flex cursor-pointer items-center gap-3 rounded-[6px] px-2.5 py-2", index === active ? "bg-sand-light" : "")}
                  >
                    {item.kind === "client" ? (
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-prune font-display text-[12px] font-bold text-warm-white">{item.badge}</span>
                    ) : (
                      <span className="grid size-8 shrink-0 place-items-center rounded-[6px] border border-line text-prune">
                        <item.icon className="size-4" aria-hidden />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium text-ink">{item.title}</span>
                      <span className="block truncate text-[12.5px] text-ink-muted tabular">{item.subtitle}</span>
                    </span>
                    {item.kind === "client" && item.inactive && <span className="text-[11px] font-medium text-warning">Inactif</span>}
                    {index === active && <CornerDownLeft className="size-3.5 text-ink-muted" aria-hidden />}
                  </div>
                </li>
              ))}
            </ul>
            <div className="flex items-center gap-4 border-t border-line bg-sand-light/60 px-4 py-2 text-[11.5px] text-ink-muted">
              <span><kbd className="font-mono">↑↓</kbd> naviguer</span>
              <span><kbd className="font-mono">Entrée</kbd> ouvrir dans Express</span>
            </div>
          </motion.div>
        </div>
  );
}
