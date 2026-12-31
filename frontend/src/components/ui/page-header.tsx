"use client";

import { createContext, useContext } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/cn";

export interface Crumb {
  label: string;
  href?: string;
}

/** Place reserved in the top bar where the current page writes its breadcrumb trail. */
const CrumbSlot = createContext<HTMLElement | null>(null);
export const CrumbSlotProvider = CrumbSlot.Provider;

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  const parent = items.filter((c) => c.href).at(-1);
  return (
    <nav aria-label="Fil d'Ariane" className="min-w-0 text-[13px]">
      <ol className="hidden items-center gap-1.5 md:flex">
        {items.map((c, i) => (
          <li key={`${c.label}-${i}`} className="flex min-w-0 items-center gap-1.5 last:shrink">
            {i > 0 && <ChevronRight className="size-3.5 shrink-0 text-ink-soft" aria-hidden />}
            {c.href ? (
              <Link href={c.href} className="whitespace-nowrap text-ink-soft underline-offset-4 hover:text-ink hover:underline">
                {c.label}
              </Link>
            ) : (
              <span aria-current="page" className="truncate font-medium text-ink">
                {c.label}
              </span>
            )}
          </li>
        ))}
      </ol>
      {parent ? (
        <Link href={parent.href!} className="flex h-11 items-center gap-1 text-[14px] font-medium text-royal md:hidden">
          <ChevronLeft className="size-4" aria-hidden /> {parent.label}
        </Link>
      ) : (
        <span className="text-[14px] font-medium md:hidden">{items.at(-1)?.label}</span>
      )}
    </nav>
  );
}

/** Title row of a screen. The trail goes to the top bar, so the page starts with its own content. */
export function PageHeader({
  title,
  description,
  actions,
  crumbs,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  crumbs?: Crumb[];
  className?: string;
}) {
  const slot = useContext(CrumbSlot);
  return (
    <header className={cn("mb-5 flex flex-col gap-3 md:flex-row md:items-end md:justify-between", className)}>
      {crumbs && slot && createPortal(<Breadcrumbs items={crumbs} />, slot)}
      <div className="min-w-0">
        <h1 className="text-[24px] leading-tight font-semibold tracking-[-0.01em] text-ink md:text-[28px]">{title}</h1>
        {description && <div className="mt-1 max-w-3xl text-ink-soft">{description}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2 max-sm:w-full max-sm:shrink max-sm:*:flex-1">{actions}</div>}
    </header>
  );
}

/** White surface with an optional header row: tables, forms, ledgers. */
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
    <section className={cn("min-w-0 rounded-panel border border-line bg-paper", className)}>
      {title && (
        <div className="flex min-h-12 items-center justify-between gap-4 border-b border-line px-4 py-2">
          <h2 className="text-[16px] font-semibold text-ink">{title}</h2>
          {aside && <div className="text-[13px] text-ink-soft">{aside}</div>}
        </div>
      )}
      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </section>
  );
}

export const textLink = "font-medium text-royal underline-offset-4 hover:underline";
