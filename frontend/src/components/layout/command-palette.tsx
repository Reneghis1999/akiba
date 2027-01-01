"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ArrowDownLeft, ArrowRightLeft, ArrowUpRight, FileText, Loader2, Search, UserPlus, UserRound, Zap } from "lucide-react";

import { useClients } from "@/hooks/queries";
import { useDebounced } from "@/hooks/use-debounced";
import { cn } from "@/lib/cn";
import { formatPhone } from "@/lib/format";
import { formatAmount } from "@/lib/money";
import { isApiError } from "@/lib/api-error";

interface Item {
  id: string;
  group: "Clients" | "Aller à";
  title: string;
  note?: string;
  aside?: string;
  href: string;
  icon: typeof Zap;
}

const ACTIONS: Item[] = [
  { id: "deposit", group: "Aller à", title: "Nouveau dépôt", href: "/dashboard/transactions/new?type=DEPOSIT", icon: ArrowDownLeft },
  { id: "withdrawal", group: "Aller à", title: "Nouveau retrait", href: "/dashboard/transactions/new?type=WITHDRAWAL", icon: ArrowUpRight },
  { id: "transfer", group: "Aller à", title: "Nouveau transfert", href: "/dashboard/transactions/new?type=TRANSFER", icon: ArrowRightLeft },
  { id: "client", group: "Aller à", title: "Nouveau client", href: "/dashboard/clients/new", icon: UserPlus },
  { id: "express", group: "Aller à", title: "Express", href: "/dashboard/express", icon: Zap },
  { id: "documents", group: "Aller à", title: "Documents", href: "/dashboard/documents", icon: FileText },
];

/** Ctrl/⌘ + K from anywhere: find a client by name or phone and open them in Express. */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open || typeof document === "undefined") return null;
  // No closing animation: it would keep the focus and swallow the next key (D, R) typed at the counter.
  return createPortal(<PaletteBody onClose={onClose} />, document.body);
}

function PaletteBody({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const text = query.trim();
  const debounced = useDebounced(text, 200);
  const searching = debounced.length >= 2;
  const clients = useClients({ page: 1, search: debounced, page_size: 7 }, searching);
  const waiting = text.length >= 2 && (text !== debounced || clients.isFetching);

  const items: Item[] = useMemo(() => {
    const found: Item[] = searching
      ? (clients.data?.results ?? []).map((c) => ({
          id: c.id,
          group: "Clients",
          title: c.full_name,
          note: c.is_active ? formatPhone(c.phone_number) : `${formatPhone(c.phone_number)}, désactivé`,
          aside: formatAmount(c.wallet.balance),
          href: `/dashboard/express?client=${c.id}`,
          icon: UserRound,
        }))
      : [];
    const q = text.toLowerCase();
    return [...found, ...(q ? ACTIONS.filter((a) => a.title.toLowerCase().includes(q)) : ACTIONS)];
  }, [clients.data, searching, text]);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    inputRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const open = (item: Item | undefined) => {
    if (!item) return;
    onClose();
    router.push(item.href);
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
      // Never open yesterday's result for a name that is still being searched.
      if (!waiting) open(items[active]);
    } else if (e.key === "Escape") {
      onClose();
    } else if (e.key === "Tab") {
      e.preventDefault();
    }
  };

  return (
    <div className="no-print fixed inset-0 z-[85] flex items-start justify-center px-3 pt-[10vh]">
      <motion.div className="absolute inset-0 bg-ink/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.12 }} onClick={onClose} />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Rechercher un client"
        className="relative w-full max-w-[600px] overflow-hidden rounded-overlay bg-paper shadow-overlay"
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
       
        transition={{ duration: 0.12 }}
        onKeyDown={onKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-line-strong px-4">
          {waiting ? <Loader2 className="size-5 animate-spin text-ink-soft" aria-hidden /> : <Search className="size-5 text-ink-soft" aria-hidden />}
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            placeholder="Nom ou téléphone du client"
            aria-label="Nom ou téléphone du client"
            className="h-14 min-w-0 flex-1 bg-transparent text-[18px] outline-none placeholder:text-ink-soft"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={items[active] ? `${listId}-${active}` : undefined}
            aria-autocomplete="list"
            autoComplete="off"
          />
          <button type="button" onClick={onClose} tabIndex={-1} className="text-[13px] text-ink-soft hover:text-ink">
            Fermer
          </button>
        </div>

        <div id={listId} ref={listRef} role="listbox" aria-label="Résultats" className="scroll-thin max-h-[56vh] overflow-y-auto p-2">
          {searching && clients.isError && <p className="px-3 py-3 text-danger">{isApiError(clients.error) ? clients.error.message : "La recherche a échoué."}</p>}
          {searching && !waiting && clients.data?.results.length === 0 && <p className="px-3 py-3 text-ink-soft">Aucun client ne correspond à « {debounced} ».</p>}
          {items.map((item, index) => {
            const Icon = item.icon;
            return (
              <div key={`${item.group}-${item.id}`}>
                {item.group !== items[index - 1]?.group && <p className="px-3 pt-2 pb-1 text-[13px] text-ink-soft">{item.group}</p>}
                <div
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={index === active}
                  data-index={index}
                  onMouseMove={() => setActive(index)}
                  onClick={() => open(item)}
                  className={cn("flex min-h-11 items-center gap-3 rounded-control px-3 py-1.5", index === active && "bg-royal-wash", item.group === "Clients" && waiting && "opacity-50")}
                >
                  <Icon className="size-4 shrink-0 text-ink-soft" aria-hidden />
                  <span className="min-w-0 flex-1 truncate">
                    <span className="font-medium">{item.title}</span>
                    {item.note && <span className="tabular ml-2 text-[13px] text-ink-soft">{item.note}</span>}
                  </span>
                  {item.aside && <span className="tabular text-[13px] font-medium">{item.aside}</span>}
                </div>
              </div>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}
