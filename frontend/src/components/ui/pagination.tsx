"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/cn";

export function Pagination({
  page,
  pageSize,
  count,
  onPageChange,
  className,
  disabled,
}: {
  page: number;
  pageSize: number;
  count: number;
  onPageChange: (page: number) => void;
  className?: string;
  disabled?: boolean;
}) {
  const pages = Math.max(1, Math.ceil(count / pageSize));
  if (count === 0) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(count, page * pageSize);

  const nums: (number | "…")[] = [];
  for (let p = 1; p <= pages; p++) {
    if (p === 1 || p === pages || Math.abs(p - page) <= 1) nums.push(p);
    else if (nums[nums.length - 1] !== "…") nums.push("…");
  }

  const btn = "inline-flex h-8 min-w-8 items-center justify-center rounded-[4px] px-2 text-[13px] tabular transition-colors";

  return (
    <nav aria-label="Pagination" className={cn("flex flex-wrap items-center justify-between gap-3", className)}>
      <p className="text-[13px] text-ink-muted tabular">
        <span className="font-medium text-ink">{start}–{end}</span> sur {count}
      </p>
      <div className="flex items-center gap-1">
        <button
          className={cn(btn, "text-ink hover:bg-sand/60 disabled:opacity-35")}
          onClick={() => onPageChange(page - 1)}
          disabled={disabled || page <= 1}
          aria-label="Page précédente"
        >
          <ChevronLeft className="size-4" />
        </button>
        {nums.map((n, i) =>
          n === "…" ? (
            <span key={`g${i}`} className="px-1 text-ink-muted">…</span>
          ) : (
            <button
              key={n}
              onClick={() => onPageChange(n)}
              disabled={disabled}
              aria-current={n === page ? "page" : undefined}
              className={cn(btn, n === page ? "bg-prune text-warm-white" : "text-ink hover:bg-sand/60")}
            >
              {n}
            </button>
          ),
        )}
        <button
          className={cn(btn, "text-ink hover:bg-sand/60 disabled:opacity-35")}
          onClick={() => onPageChange(page + 1)}
          disabled={disabled || page >= pages}
          aria-label="Page suivante"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
    </nav>
  );
}
