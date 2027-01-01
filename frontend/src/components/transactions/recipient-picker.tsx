"use client";

import { useId, useState } from "react";

import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { ErrorState } from "@/components/ui/states";
import { useRecipients } from "@/hooks/queries";
import { useDebounced } from "@/hooks/use-debounced";
import { cn } from "@/lib/cn";
import { formatPhone } from "@/lib/format";
import { useSession } from "@/providers/session-provider";
import type { Recipient } from "@/types/api";

/**
 * Who receives a transfer. An agent finds their own clients by name, and anyone else's
 * by complete phone number only: Django decides, and never sends a balance.
 */
export function RecipientPicker({
  clientId,
  value,
  onChange,
  invalid,
  inputRef,
}: {
  clientId: string;
  value: Recipient | null;
  onChange: (r: Recipient | null) => void;
  invalid?: boolean;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}) {
  const id = useId();
  const isAdmin = useSession().role === "ADMIN";
  const [search, setSearch] = useState("");
  const [active, setActive] = useState(0);
  const text = search.trim();
  const debounced = useDebounced(text, 250);
  const recipients = useRecipients(clientId, debounced);
  const waiting = text !== debounced || recipients.isFetching;
  const rows = text ? (recipients.data ?? []) : [];

  const choose = (r: Recipient | undefined) => {
    if (r?.is_active) onChange(r);
  };

  if (value)
    return (
      <div className="flex items-center justify-between gap-4 rounded-control bg-rail px-3 py-2">
        <div className="min-w-0">
          <p className="font-semibold [overflow-wrap:anywhere]">{value.full_name}</p>
          <p className="tabular text-[13px] text-ink-soft">{formatPhone(value.phone_number)}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          aria-label="Changer de bénéficiaire"
          onClick={() => onChange(null)}
        >
          Changer
        </Button>
      </div>
    );

  return (
    <div>
      <SearchInput
        ref={inputRef}
        label="Bénéficiaire"
        placeholder="Nom ou téléphone"
        value={search}
        busy={!!text && waiting}
        inputClassName="h-12 text-[16px]"
        role="combobox"
        aria-expanded={rows.length > 0}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={rows[active] ? `${id}-${active}` : undefined}
        aria-describedby={`${id}-help`}
        aria-invalid={invalid || undefined}
        onChange={(v) => {
          setSearch(v);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(0, Math.min(rows.length - 1, a + (e.key === "ArrowDown" ? 1 : -1))));
          } else if (e.key === "Enter") {
            // Enter picks a name here; it never submits the amount below.
            e.preventDefault();
            if (!waiting) choose(rows[active]);
          }
        }}
      />
      <div id={`${id}-list`} role="listbox" aria-label="Bénéficiaires possibles" className={cn("mt-1", waiting && "opacity-60")}>
        {rows.map((r, i) => (
          <div
            key={r.id}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === active}
            aria-disabled={!r.is_active || undefined}
            onClick={() => choose(r)}
            className={cn("flex min-h-13 items-center justify-between gap-3 rounded-control px-3 py-1.5", i === active ? "bg-rail" : "hover:bg-rail", !r.is_active && "cursor-not-allowed")}
          >
            <span className="min-w-0">
              <span className="block font-medium [overflow-wrap:anywhere]">{r.full_name}</span>
              <span className="tabular block text-[13px] text-ink-soft">{formatPhone(r.phone_number)}</span>
            </span>
            {!r.is_active && <StatusBadge active={false} />}
          </div>
        ))}
      </div>
      {recipients.isError && text && <ErrorState className="mt-1" compact error={recipients.error} onRetry={() => recipients.refetch()} />}
      <p id={`${id}-help`} aria-live="polite" className="mt-1 text-[13px] text-ink-soft">
        {text && !waiting && recipients.data?.length === 0
          ? `Aucun client ne correspond à « ${debounced} ».${isAdmin ? "" : " Si un autre agent le suit, tapez son numéro de téléphone complet."}`
          : !text && !isAdmin && "Vos clients : leur nom suffit. Les autres clients AKIBA : leur numéro de téléphone complet."}
      </p>
    </div>
  );
}
