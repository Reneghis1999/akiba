import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/cn";

export interface Crumb {
  label: string;
  href?: string;
}

export function Breadcrumbs({ items, className }: { items: Crumb[]; className?: string }) {
  return (
    <nav aria-label="Fil d'Ariane" className={cn("flex flex-wrap items-center gap-1 text-[12.5px] text-ink-muted", className)}>
      {items.map((c, i) => (
        <span key={`${c.label}-${i}`} className="flex items-center gap-1">
          {i > 0 && <ChevronRight className="size-3 opacity-60" aria-hidden />}
          {c.href ? (
            <Link href={c.href} className="hover:text-graphite hover:underline underline-offset-2">
              {c.label}
            </Link>
          ) : (
            <span aria-current="page" className="text-ink">{c.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

/** Editorial page header: index number, title, deck and actions. */
export function PageHeader({
  index,
  title,
  description,
  actions,
  crumbs,
  className,
}: {
  index?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  crumbs?: Crumb[];
  className?: string;
}) {
  return (
    <header className={cn("mb-7 border-b border-line pb-6", className)}>
      {crumbs && <Breadcrumbs items={crumbs} className="mb-4" />}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          {index && (
            <p className="mb-2 font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-emerald">{index}</p>
          )}
          <h1 className="text-[28px] leading-[1.05] font-semibold text-ink md:text-[34px]">{title}</h1>
          {description && <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink-muted">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

/** Section label used between ledger blocks. */
export function SectionTitle({ children, aside, className }: { children: React.ReactNode; aside?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mb-3 flex items-baseline justify-between gap-4", className)}>
      <h2 className="font-display text-[17px] font-semibold text-ink">{children}</h2>
      {aside && <div className="text-[13px] text-ink-muted">{aside}</div>}
    </div>
  );
}
