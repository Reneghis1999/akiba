import { ArrowDownLeft, ArrowUpRight } from "lucide-react";

import { cn } from "@/lib/cn";
import { ROLE_LABEL, TYPE_LABEL } from "@/lib/format";
import type { TransactionType, UserRole } from "@/types/api";

/** Dot and word: the state never relies on colour alone. */
export function StatusBadge({ active, className }: { active: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[13px] whitespace-nowrap", active ? "text-ink" : "text-ink-soft", className)}>
      <span className={cn("size-2 rounded-full", active ? "bg-success" : "border border-ink-soft")} aria-hidden />
      {active ? "Actif" : "Désactivé"}
    </span>
  );
}

export function RoleBadge({ role }: { role: UserRole }) {
  return (
    <span className={cn("inline-flex rounded-control px-1.5 py-0.5 text-[12px] font-medium whitespace-nowrap", role === "ADMIN" ? "bg-ink text-paper" : "bg-muted text-ink")}>
      {ROLE_LABEL[role]}
    </span>
  );
}

/** Blue arrow in for a deposit, brass arrow out for a withdrawal. */
export function TypeMark({ type, label = true, className }: { type: TransactionType; label?: boolean; className?: string }) {
  const deposit = type === "DEPOSIT";
  const Icon = deposit ? ArrowDownLeft : ArrowUpRight;
  return (
    <span className={cn("inline-flex items-center gap-2 align-middle font-medium whitespace-nowrap", className)}>
      <span className={cn("grid size-6 place-items-center rounded-control", deposit ? "bg-royal-wash text-royal" : "bg-brass-wash text-brass-deep")}>
        <Icon className="size-4" aria-hidden />
      </span>
      {label ? TYPE_LABEL[type] : <span className="sr-only">{TYPE_LABEL[type]}</span>}
    </span>
  );
}
