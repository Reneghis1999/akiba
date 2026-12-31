"use client";

import { forwardRef } from "react";
import { Loader2, Search, X } from "lucide-react";

import { cn } from "@/lib/cn";
import { controlClass } from "./field";

export const SearchInput = forwardRef<
  HTMLInputElement,
  { value: string; onChange: (v: string) => void; label: string; busy?: boolean; className?: string; inputClassName?: string } & Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    "value" | "onChange"
  >
>(function SearchInput({ value, onChange, className, inputClassName, label, busy, ...rest }, ref) {
  const Icon = busy ? Loader2 : Search;
  return (
    <div className={cn("relative", className)}>
      <Icon className={cn("pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-soft", busy && "animate-spin")} aria-hidden />
      <input
        ref={ref}
        type="search"
        autoComplete="off"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={controlClass(false, cn("pr-10 pl-9", inputClassName))}
        {...rest}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          className="absolute top-1/2 right-1 grid size-8 -translate-y-1/2 place-items-center rounded-control text-ink-soft hover:text-ink"
          aria-label="Effacer la recherche"
        >
          <X className="size-4" aria-hidden />
        </button>
      )}
    </div>
  );
});
