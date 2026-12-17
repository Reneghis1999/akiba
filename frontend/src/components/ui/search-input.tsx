"use client";

import { forwardRef } from "react";
import { Search, X } from "lucide-react";

import { cn } from "@/lib/cn";

export const SearchInput = forwardRef<
  HTMLInputElement,
  { value: string; onChange: (v: string) => void; placeholder?: string; className?: string; label: string; kbd?: string } & Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    "value" | "onChange"
  >
>(function SearchInput({ value, onChange, placeholder, className, label, kbd, ...rest }, ref) {
  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
      <input
        ref={ref}
        type="search"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-10 w-full rounded-[var(--radius-sm)] border border-line bg-warm-white pl-9 pr-16 text-sm outline-none placeholder:text-ink-muted/70 focus:border-prune focus:ring-2 focus:ring-prune/15 [&::-webkit-search-cancel-button]:hidden"
        {...rest}
      />
      <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
        {value && (
          <button type="button" onClick={() => onChange("")} className="rounded p-1 text-ink-muted hover:text-ink" aria-label="Effacer la recherche">
            <X className="size-3.5" />
          </button>
        )}
        {kbd && !value && <kbd className="rounded border border-line bg-sand-light px-1.5 py-px font-mono text-[10.5px] text-ink-muted">{kbd}</kbd>}
      </div>
    </div>
  );
});
