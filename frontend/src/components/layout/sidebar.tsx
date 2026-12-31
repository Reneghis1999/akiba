"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/cn";
import { useSession } from "@/providers/session-provider";
import { isActive, navFor } from "./nav-items";

export function MainNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const user = useSession();
  return (
    <nav aria-label="Navigation principale" className="flex flex-col gap-4 p-3">
      {navFor(user.role).map((group) => (
        <ul key={group[0]!.href} className="flex flex-col gap-0.5">
          {group.map((item) => {
            const active = isActive(pathname, item);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-9 items-center gap-3 rounded-control px-3 font-medium transition-colors max-lg:h-11 max-lg:text-[16px]",
                    active ? "bg-royal text-paper" : "text-ink hover:bg-muted",
                  )}
                >
                  <Icon className={cn("size-4 shrink-0", !active && "text-ink-soft")} aria-hidden />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      ))}
    </nav>
  );
}

const BAR = [
  { href: "/dashboard", exact: true, label: "Accueil" },
  { href: "/dashboard/clients", label: "Clients" },
  { href: "/dashboard/express", label: "Express" },
  { href: "/dashboard/transactions", label: "Transactions" },
];

/** Thumb-reach navigation under 1024px; everything else sits behind "Menu". */
export function BottomBar({ onOpenMenu, menuIcon: MenuIcon }: { onOpenMenu: () => void; menuIcon: React.ComponentType<{ className?: string }> }) {
  const pathname = usePathname();
  const user = useSession();
  const items = navFor(user.role).flat();
  const cell = "flex flex-1 flex-col items-center justify-center gap-1 text-[12px] font-medium";
  return (
    <nav aria-label="Navigation rapide" className="no-print fixed inset-x-0 bottom-0 z-30 flex h-16 border-t border-line-strong bg-paper pb-[env(safe-area-inset-bottom)] lg:hidden">
      {BAR.map((b) => {
        const Icon = items.find((i) => i.href === b.href)!.icon;
        const active = isActive(pathname, b);
        return (
          <Link key={b.href} href={b.href} aria-current={active ? "page" : undefined} className={cn(cell, active ? "text-royal shadow-[inset_0_3px_0_var(--royal)]" : "text-ink-soft")}>
            <Icon className="size-5" aria-hidden />
            {b.label}
          </Link>
        );
      })}
      <button type="button" onClick={onOpenMenu} className={cn(cell, "text-ink-soft")}>
        <MenuIcon className="size-5" aria-hidden />
        Menu
      </button>
    </nav>
  );
}
