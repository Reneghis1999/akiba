import { cn } from "@/lib/cn";

/** Label/value ledger used on detail pages and receipts. */
export function DataList({ items, className, columns = 1 }: { items: { label: string; value: React.ReactNode; mono?: boolean }[]; className?: string; columns?: 1 | 2 }) {
  return (
    <dl className={cn("grid gap-x-8", columns === 2 ? "sm:grid-cols-2" : "", className)}>
      {items.map((it) => (
        <div key={it.label} className="flex items-baseline justify-between gap-4 border-b border-dashed border-line py-2.5 last:border-b-0 sm:[&:nth-last-child(2)]:border-b-0">
          <dt className="shrink-0 text-[13px] text-ink-muted">{it.label}</dt>
          <dd className={cn("min-w-0 text-right text-sm text-ink break-words", it.mono && "font-mono text-[12.5px]")}>{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}
