import { cn } from "@/lib/cn";

export interface DataItem {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}

/** Label/value ledger: detail pages, recaps, receipts. */
export function DataList({ items, className, columns = 1 }: { items: DataItem[]; className?: string; columns?: 1 | 2 }) {
  return (
    <dl className={cn("grid gap-x-10", columns === 2 && "sm:grid-cols-2", className)}>
      {items.map((it) => (
        <div key={it.label} className="flex items-baseline justify-between gap-4 border-b border-line py-2.5 last:border-b-0">
          <dt className="shrink-0 text-ink-soft">{it.label}</dt>
          <dd className={cn("min-w-0 text-right break-words text-ink", it.mono && "font-mono text-[13px]")}>{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}
