import { ArrowDownLeft, ArrowRightLeft, ArrowUpRight } from "lucide-react";

import { cn } from "@/lib/cn";
import { isMoneyIn, ROLE_LABEL, TYPE_LABEL } from "@/lib/format";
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

/** Blue for money in, brass for money out; the double arrow is a transfer. */
export function TypeMark({ type, label = true, className }: { type: TransactionType; label?: boolean; className?: string }) {
  const Icon = type === "DEPOSIT" ? ArrowDownLeft : type === "WITHDRAWAL" ? ArrowUpRight : ArrowRightLeft;
  return (
    <span className={cn("inline-flex items-center gap-2 align-middle font-medium whitespace-nowrap", className)}>
      <span className={cn("grid size-6 place-items-center rounded-control", isMoneyIn(type) ? "bg-royal-wash text-royal" : "bg-brass-wash text-brass-deep")}>
        <Icon className="size-4" aria-hidden />
      </span>
      {label ? TYPE_LABEL[type] : <span className="sr-only">{TYPE_LABEL[type]}</span>}
    </span>
  );
}
