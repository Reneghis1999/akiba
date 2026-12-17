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

/** Compact page header for the back-office: breadcrumbs, title, short description, actions. */
export function PageHeader({
  title,
  description,
  actions,
  crumbs,
  className,
}: {
  /** Kept for call-site compatibility; not displayed in the internal layout. */
  index?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  crumbs?: Crumb[];
  className?: string;
}) {
  return (
    <header className={cn("mb-6", className)}>
      {crumbs && <Breadcrumbs items={crumbs} className="mb-2" />}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <h1 className="text-[22px] leading-tight font-semibold text-ink">{title}</h1>
          {description && <div className="mt-1 max-w-3xl text-[13.5px] leading-relaxed text-ink-muted">{description}</div>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

/** Section label inside a page or a panel. */
export function SectionTitle({ children, aside, className }: { children: React.ReactNode; aside?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mb-3 flex items-baseline justify-between gap-4", className)}>
      <h2 className="text-[15px] font-semibold text-ink">{children}</h2>
      {aside && <div className="text-[13px] text-ink-muted">{aside}</div>}
    </div>
  );
}

/** White working surface with an optional header row — the base block of every screen. */
export function Panel({
  title,
  aside,
  children,
  className,
  bodyClassName,
}: {
  title?: React.ReactNode;
  aside?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("rounded-[var(--radius-md)] border border-line bg-paper", className)}>
      {title && (
        <div className="flex items-center justify-between gap-4 border-b border-line px-4 py-3">
          <h2 className="text-[14px] font-semibold text-ink">{title}</h2>
          {aside && <div className="text-[12.5px] text-ink-muted">{aside}</div>}
        </div>
      )}
      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </section>
  );
}
