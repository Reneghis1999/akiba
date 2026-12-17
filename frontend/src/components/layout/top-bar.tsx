"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, LogOut, UserRound } from "lucide-react";

import { Menu, menuItemClass } from "@/components/ui/menu";
import { formatDateLong, fullName, initials, ROLE_LABEL } from "@/lib/format";
import { useSession } from "@/providers/session-provider";
import { sectionFor } from "./nav-items";

/** Desktop header: current section, business date (Lomé) and the account menu. */
export function TopBar({ onLogout }: { onLogout: () => void }) {
  const pathname = usePathname();
  const user = useSession();
  const section = sectionFor(pathname);

  return (
    <header className="no-print sticky top-0 z-20 hidden h-14 items-center gap-4 border-b border-line bg-canvas/95 px-10 backdrop-blur-[2px] lg:flex">
      <p className="flex min-w-0 items-center gap-2 text-[13px]">
        <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-ink-muted">AKIBA</span>
        <span className="text-line-strong" aria-hidden>/</span>
        <span className="truncate font-medium text-ink">{section?.label ?? "Espace de travail"}</span>
      </p>
      <p className="ml-auto text-[13px] text-ink-muted first-letter:uppercase">{formatDateLong(new Date())}</p>
      <Menu
        label="Menu du compte"
        trigger={({ open, toggle, id }) => (
          <button
            onClick={toggle}
            aria-expanded={open}
            aria-controls={id}
            aria-haspopup="menu"
            className="flex items-center gap-2.5 rounded-[6px] py-1 pr-1.5 pl-1 hover:bg-mist"
          >
            <span className="grid size-8 place-items-center rounded-full bg-night font-display text-[12px] font-bold text-paper">{initials(user)}</span>
            <span className="text-left leading-tight">
              <span className="block max-w-[180px] truncate text-[13px] font-medium text-ink">{fullName(user) || user.email}</span>
              <span className="block text-[11.5px] text-ink-muted">{ROLE_LABEL[user.role]}</span>
            </span>
            <ChevronDown className="size-4 text-ink-muted" aria-hidden />
          </button>
        )}
      >
        {(close) => (
          <>
            <p className="border-b border-line px-3 py-2 text-[12px] text-ink-muted">{user.email}</p>
            <Link role="menuitem" href="/dashboard/profile" onClick={close} className={menuItemClass}>
              <UserRound className="size-4 text-ink-muted" aria-hidden /> Mon profil
            </Link>
            <button role="menuitem" onClick={() => { close(); onLogout(); }} className={menuItemClass}>
              <LogOut className="size-4 text-ink-muted" aria-hidden /> Se déconnecter
            </button>
          </>
        )}
      </Menu>
    </header>
  );
}
