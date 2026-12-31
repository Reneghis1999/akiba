"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/cn";
import { IconButton } from "./button";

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
  if (count === 0) return null;
  const pages = Math.max(1, Math.ceil(count / pageSize));
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(count, page * pageSize);
  return (
    <nav aria-label="Pagination" className={cn("flex items-center justify-between gap-3 border-t border-line px-4 py-2 text-[13px] text-ink-soft", className)}>
      <p className="tabular" aria-live="polite">
        <span className="font-medium text-ink">
          {start} à {end}
        </span>{" "}
        sur {count}
      </p>
      {pages > 1 && (
        <div className="flex items-center gap-1">
          <IconButton label="Page précédente" onClick={() => onPageChange(page - 1)} disabled={disabled || page <= 1} className="disabled:opacity-35">
            <ChevronLeft className="size-4" aria-hidden />
          </IconButton>
          <span className="tabular px-1">
            Page {page} sur {pages}
          </span>
          <IconButton label="Page suivante" onClick={() => onPageChange(page + 1)} disabled={disabled || page >= pages} className="disabled:opacity-35">
            <ChevronRight className="size-4" aria-hidden />
          </IconButton>
        </div>
      )}
    </nav>
  );
}
