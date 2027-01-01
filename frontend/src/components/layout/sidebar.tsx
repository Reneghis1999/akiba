"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Search } from "lucide-react";

import { Logo, LogoMark } from "@/components/brand/logo";
import { cn } from "@/lib/cn";
import { fullName, ROLE_LABEL } from "@/lib/format";
import { useSession } from "@/providers/session-provider";
import { isActive, navFor } from "./nav-items";

/** Blue cover of the register, on the left from 1024px. The sign-in screen folds onto it. */
export const COVER = "on-royal no-print fixed inset-y-0 left-0 z-30 hidden w-[232px] flex-col bg-royal text-paper lg:flex";

function SearchButton({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Rechercher un client"
      aria-keyshortcuts="Control+K"
      className={cn("flex items-center gap-2.5 rounded-control bg-royal-deep px-3 text-sky transition-colors hover:text-paper", className)}
    >
      <Search className="size-4 shrink-0" aria-hidden />
      <span className="truncate">
        Rechercher<span className="lg:hidden"> un client</span>
      </span>
      <kbd className="ml-auto font-sans text-[12px] whitespace-nowrap max-lg:hidden">Ctrl K</kbd>
    </button>
  );
}

/** Index tabs: the current section is cut out of the cover and joins the page. */
export function MainNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const user = useSession();
  return (
    <nav aria-label="Navigation principale" className="flex flex-col gap-4 py-2 pl-3">
      {navFor(user.role).map((group) => (
        <ul key={group[0]!.href} className="flex flex-col gap-0.5">
          {group.map((item) => {
            const active = isActive(pathname, item);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  prefetch
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-10 items-center gap-3 rounded-l-panel px-3 font-medium transition-colors max-lg:h-12 max-lg:text-[16px]",
                    active ? "bg-paper text-royal" : "text-paper hover:bg-royal-deep",
                  )}
                >
                  <Icon className={cn("size-4 shrink-0", !active && "text-sky")} aria-hidden />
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

/** Who is signed in on this workstation, and the way out: counters are shared. */
export function Account({ onLogout }: { onLogout: () => void }) {
  const user = useSession();
  return (
    <div className="border-t border-white/15 p-3">
      <div className="px-3 pt-1 pb-2">
        <p className="truncate font-medium">{fullName(user) || user.email}</p>
        <p className="text-[13px] text-sky">{ROLE_LABEL[user.role]}</p>
      </div>
      <button type="button" onClick={onLogout} className="flex h-10 w-full items-center gap-3 rounded-control px-3 font-medium text-paper transition-colors hover:bg-royal-deep max-lg:h-12">
        <LogOut className="size-4 text-sky" aria-hidden /> Se déconnecter
      </button>
    </div>
  );
}

export function Sidebar({ onLogout, onOpenPalette }: { onLogout: () => void; onOpenPalette: () => void }) {
  return (
    <aside className={COVER}>
      <Link href="/dashboard" aria-label="AKIBA, vue d'ensemble" className="flex h-16 shrink-0 items-center px-6">
        <Logo inverse />
      </Link>
      <SearchButton onClick={onOpenPalette} className="mx-3 mb-3 h-10 shrink-0" />
      <div className="scroll-thin flex-1 overflow-y-auto">
        <MainNav />
      </div>
      <Account onLogout={onLogout} />
    </aside>
  );
}

/** Under 1024px the cover folds into a top strip with the client search. */
export function MobileBar({ onOpenPalette }: { onOpenPalette: () => void }) {
  return (
    <header className="on-royal no-print sticky top-0 z-20 flex h-14 items-center gap-3 bg-royal px-4 lg:hidden">
      <Link href="/dashboard" aria-label="AKIBA, vue d'ensemble" className="grid size-11 -ml-2 place-items-center">
        <LogoMark inverse className="size-7" />
      </Link>
      <SearchButton onClick={onOpenPalette} className="h-11 min-w-0 flex-1 text-[16px]" />
    </header>
  );
}

const BAR = [
  { href: "/dashboard", exact: true, label: "Accueil" },
  { href: "/dashboard/clients", label: "Clients" },
  { href: "/dashboard/express", label: "Express" },
  { href: "/dashboard/transactions", label: "Transactions" },
];

/** The same index tabs within thumb reach under 1024px; everything else sits behind "Menu". */
export function BottomBar({ onOpenMenu, menuIcon: MenuIcon }: { onOpenMenu: () => void; menuIcon: React.ComponentType<{ className?: string }> }) {
  const pathname = usePathname();
  const user = useSession();
  const items = navFor(user.role).flat();
  const cell = "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-b-panel text-[12px] font-medium";
  return (
    <nav aria-label="Navigation rapide" className="on-royal no-print fixed inset-x-0 bottom-0 z-30 bg-royal px-1 pb-[calc(6px+env(safe-area-inset-bottom))] lg:hidden">
      <div className="flex h-14">
        {BAR.map((b) => {
          const Icon = items.find((i) => i.href === b.href)!.icon;
          const active = isActive(pathname, b);
          return (
            <Link key={b.href} href={b.href} prefetch aria-current={active ? "page" : undefined} className={cn(cell, active ? "bg-paper text-royal" : "text-sky")}>
              <Icon className="size-5" aria-hidden />
              {b.label}
            </Link>
          );
        })}
        <button type="button" onClick={onOpenMenu} className={cn(cell, "text-sky")}>
          <MenuIcon className="size-5" aria-hidden />
          Menu
        </button>
      </div>
    </nav>
  );
}
