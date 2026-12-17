"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Command, LogOut } from "lucide-react";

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
          <Logo tone="mist" />
        </Link>
      </div>

      <button
        onClick={onOpenPalette}
        className="mx-4 mb-6 flex items-center gap-2 rounded-[6px] border border-white/12 bg-white/[0.04] px-3 py-2 text-left text-[13px] text-mist/70 transition-colors hover:border-white/25 hover:text-paper"
      >
        Rechercher un client
        <span className="ml-auto inline-flex items-center gap-0.5 rounded border border-white/15 px-1.5 py-px font-mono text-[10px]">
          <Command className="size-2.5" aria-hidden />K
        </span>
      </button>

      <nav aria-label="Navigation de l'espace de travail" className="flex-1 px-3">
        <p className="mb-2 px-2 font-mono text-[10px] uppercase tracking-[0.22em] text-night-muted">Registre</p>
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
                    active ? "bg-white/[0.08] text-paper" : "text-night-muted hover:bg-white/[0.04] hover:text-paper",
                  )}
                >
                  <span className={cn("absolute top-2 bottom-2 left-0 w-[3px] rounded-r bg-emerald transition-opacity", active ? "opacity-100" : "opacity-0")} aria-hidden />
                  <span className="w-5 font-mono text-[10.5px] text-night-muted tabular">{String(i + 1).padStart(2, "0")}</span>
                  <Icon className={cn("size-[17px]", item.accent ? "text-emerald-bright" : "")} aria-hidden />
                  <span className="font-medium">{item.label}</span>
                  {item.accent && <span className="ml-auto rounded-[3px] bg-emerald px-1.5 py-px text-[9.5px] font-bold uppercase tracking-wider text-paper">Ops</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-night-line p-3">
        <div className="flex items-center gap-3 p-2">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-mist font-display text-[13px] font-bold text-night">{initials(user)}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13.5px] font-medium text-paper">{fullName(user) || user.email}</span>
            <span className="block text-[11.5px] text-night-muted">{ROLE_LABEL[user.role]}</span>
          </span>
        </div>
        <button onClick={onLogout} className="mt-1 flex w-full items-center gap-3 rounded-[6px] px-2 py-2 text-[13px] text-night-muted hover:bg-white/[0.05] hover:text-paper">
          <LogOut className="size-4" aria-hidden /> Déconnexion
        </button>
      </div>
    </div>
  );
}
