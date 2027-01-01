import { Fragment } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";

import { cn } from "@/lib/cn";

export interface Crumb {
  label: string;
  href?: string;
}

/** Way back to the parent screens. The current one is not repeated: its title follows immediately. */
function Breadcrumbs({ items }: { items: Crumb[] }) {
  const parents = items.filter((c) => c.href);
  if (!parents.length) return null;
  return (
    <nav aria-label="Fil d'Ariane" className="-mt-2 mb-1 flex min-h-11 items-center gap-1.5 lg:-mt-1 lg:min-h-7">
      <ChevronLeft className="-ml-1 size-4 shrink-0 text-royal" aria-hidden />
      {parents.map((c, i) => (
        <Fragment key={c.href}>
          {i > 0 && (
            <span aria-hidden className="text-ink-soft">
              /
            </span>
          )}
          <Link href={c.href!} className={cn(textLink, "truncate max-lg:py-3")}>
            {c.label}
          </Link>
        </Fragment>
      ))}
    </nav>
  );
}

/** Title row of a screen: where we are, then what can be done here. */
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
  return (
    <header className={cn("mb-6", className)}>
      {crumbs && <Breadcrumbs items={crumbs} />}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 className="text-[24px] leading-tight font-semibold tracking-[-0.01em] text-ink md:text-[28px]">{title}</h1>
          {description && <div className="mt-1 max-w-3xl text-ink-soft">{description}</div>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2 max-sm:w-full max-sm:shrink max-sm:*:flex-1">{actions}</div>}
      </div>
    </header>
  );
}

/** Section of the register: a title sitting on an ink rule, then its content straight on the page. */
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
    <section className={cn("min-w-0", className)}>
      {title && (
        <div className="flex min-h-9 items-end justify-between gap-4 pb-2">
          <h2 className="text-[16px] leading-snug font-semibold text-ink">{title}</h2>
          {aside && <div className="text-[13px] text-ink-soft max-lg:[&_a]:-my-3.5 max-lg:[&_a]:inline-block max-lg:[&_a]:py-3.5">{aside}</div>}
        </div>
      )}
      <div className={cn("border-t-2 border-ink", bodyClassName)}>{children}</div>
    </section>
  );
}

export const textLink = "font-medium text-royal underline-offset-4 hover:underline";
