"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Search } from "lucide-react";

import { LogoMark } from "@/components/brand/logo";
import { cn } from "@/lib/cn";
import { fullName, initials, ROLE_LABEL } from "@/lib/format";
import { useSession } from "@/providers/session-provider";
import { NAV_GROUPS, NAV_ITEMS, isActive } from "./nav-items";

export function SidebarContent({ onNavigate, onOpenPalette, onLogout }: { onNavigate?: () => void; onOpenPalette: () => void; onLogout: () => void }) {
  const pathname = usePathname();
  const user = useSession();
  const items = NAV_ITEMS.filter((i) => !i.roles || i.roles.includes(user.role));

  return (
    <div className="flex h-full flex-col text-[13.5px]">
      <Link href="/dashboard" onClick={onNavigate} className="flex h-14 shrink-0 items-center gap-2.5 border-b border-night-line px-4" aria-label="AKIBA — vue d'ensemble">
        <LogoMark className="size-7" tone="mist" />
        <span className="leading-tight">
          <span className="block text-[14px] font-semibold text-paper">AKIBA</span>
          <span className="block text-[11px] text-night-muted">Back-office</span>
        </span>
      </Link>

      <div className="px-3 pt-3">
        <button
          onClick={onOpenPalette}
          className="flex h-9 w-full items-center gap-2 rounded-[var(--radius-sm)] border border-night-line bg-white/[0.03] px-2.5 text-left text-[13px] text-night-muted hover:border-white/20 hover:text-paper"
        >
          <Search className="size-4" aria-hidden />
          Client…
          <kbd className="ml-auto rounded border border-night-line px-1.5 font-mono text-[10.5px]">Ctrl K</kbd>
        </button>
      </div>

      <nav aria-label="Navigation principale" className="scrollbar-thin flex-1 overflow-y-auto px-3 py-2">
        {NAV_GROUPS.map((group) => {
          const groupItems = items.filter((i) => i.group === group);
          if (groupItems.length === 0) return null;
          return (
            <div key={group} className="mt-3 first:mt-1">
              <p className="px-2.5 pb-1 text-[11px] font-medium text-night-muted">{group}</p>
              <ul className="space-y-px">
                {groupItems.map((item) => {
                  const active = isActive(pathname, item);
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex h-9 items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 transition-colors",
                          active ? "bg-white/[0.09] font-medium text-paper" : "text-[#c9c9c4] hover:bg-white/[0.05] hover:text-paper",
                        )}
                      >
                        <Icon className={cn("size-4 shrink-0", active ? "text-emerald-bright" : "text-night-muted")} aria-hidden />
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-night-line p-3">
        <div className="flex items-center gap-2.5 px-1">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-mist text-[11.5px] font-semibold text-night">{initials(user)}</span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[13px] font-medium text-paper">{fullName(user) || user.email}</span>
            <span className="block text-[11.5px] text-night-muted">{ROLE_LABEL[user.role]}</span>
          </span>
          <button onClick={onLogout} className="rounded p-1.5 text-night-muted hover:bg-white/[0.06] hover:text-paper" aria-label="Se déconnecter" title="Se déconnecter">
            <LogOut className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
