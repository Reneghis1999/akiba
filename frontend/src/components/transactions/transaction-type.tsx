import { ArrowDownLeft, ArrowUpRight } from "lucide-react";

import { cn } from "@/lib/cn";
import { TYPE_LABEL } from "@/lib/format";
import type { TransactionType } from "@/types/api";

export function TransactionTypeTag({ type, className }: { type: TransactionType; className?: string }) {
  const deposit = type === "DEPOSIT";
  const Icon = deposit ? ArrowDownLeft : ArrowUpRight;
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[13px] font-medium", deposit ? "text-success" : "text-graphite", className)}>
      <span className={cn("grid size-5 place-items-center rounded-full", deposit ? "bg-success-bg" : "bg-mist")}>
        <Icon className="size-3" aria-hidden />
      </span>
      {TYPE_LABEL[type]}
    </span>
  );
}
