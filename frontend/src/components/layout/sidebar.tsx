"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Command, LogOut, UserRound } from "lucide-react";

import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/cn";
import { fullName, initials, ROLE_LABEL } from "@/lib/format";
import { useSession } from "@/providers/session-provider";
import { NAV_ITEMS, isActive } from "./nav-items";

export function SidebarContent({ onNavigate, onOpenPalette, onLogout }: { onNavigate?: () => void; onOpenPalette: () => void; onLogout: () => void }) {
  const pathname = usePathname();
  const user = useSession();
  const items = NAV_ITEMS.filter((i) => !i.roles || i.roles.includes(user.role));

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pt-6 pb-7">
        <Link href="/dashboard" onClick={onNavigate} aria-label="AKIBA — tableau de bord">
          <Logo tone="sand" />
        </Link>
      </div>

      <button
        onClick={onOpenPalette}
        className="mx-4 mb-6 flex items-center gap-2 rounded-[6px] border border-white/12 bg-white/[0.04] px-3 py-2 text-left text-[13px] text-sand/70 transition-colors hover:border-white/25 hover:text-warm-white"
      >
        Rechercher un client
        <span className="ml-auto inline-flex items-center gap-0.5 rounded border border-white/15 px-1.5 py-px font-mono text-[10px]">
          <Command className="size-2.5" aria-hidden />K
        </span>
      </button>

      <nav aria-label="Navigation de l'espace de travail" className="flex-1 px-3">
        <p className="mb-2 px-2 font-mono text-[10px] uppercase tracking-[0.22em] text-sand/40">Registre</p>
        <ul className="space-y-px">
          {items.map((item, i) => {
            const active = isActive(pathname, item);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-[6px] px-2.5 py-2.5 text-[14px] transition-colors",
                    active ? "bg-white/[0.08] text-warm-white" : "text-sand/70 hover:bg-white/[0.04] hover:text-warm-white",
                  )}
                >
                  <span className={cn("absolute top-2 bottom-2 left-0 w-[3px] rounded-r bg-signal transition-opacity", active ? "opacity-100" : "opacity-0")} aria-hidden />
                  <span className="w-5 font-mono text-[10.5px] text-sand/35 tabular">{String(i + 1).padStart(2, "0")}</span>
                  <Icon className={cn("size-[17px]", item.accent ? "text-signal" : "")} aria-hidden />
                  <span className="font-medium">{item.label}</span>
                  {item.accent && <span className="ml-auto rounded-[3px] bg-signal px-1.5 py-px text-[9.5px] font-bold uppercase tracking-wider text-warm-white">Ops</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-white/10 p-3">
        <Link
          href="/dashboard/profile"
          onClick={onNavigate}
          aria-current={pathname === "/dashboard/profile" ? "page" : undefined}
          className="flex items-center gap-3 rounded-[6px] p-2 hover:bg-white/[0.05]"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sand font-display text-[13px] font-bold text-prune-deep">{initials(user)}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13.5px] font-medium text-warm-white">{fullName(user) || user.email}</span>
            <span className="block text-[11.5px] text-sand/55">{ROLE_LABEL[user.role]}</span>
          </span>
          <UserRound className="size-4 text-sand/40" aria-hidden />
        </Link>
        <button onClick={onLogout} className="mt-1 flex w-full items-center gap-3 rounded-[6px] px-2 py-2 text-[13px] text-sand/60 hover:bg-white/[0.05] hover:text-warm-white">
          <LogOut className="size-4" aria-hidden /> Déconnexion
        </button>
      </div>
    </div>
  );
}
