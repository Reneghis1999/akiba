"use client";

import Link from "next/link";
import { ChevronDown, LogOut, Search, UserRound } from "lucide-react";

import { LogoMark } from "@/components/brand/logo";
import { Menu, menuItemClass } from "@/components/ui/menu";
import { fullName, initials, ROLE_LABEL } from "@/lib/format";
import { useSession } from "@/providers/session-provider";

export function TopBar({ onLogout, onOpenPalette, crumbRef }: { onLogout: () => void; onOpenPalette: () => void; crumbRef: (node: HTMLElement | null) => void }) {
  const user = useSession();
  return (
    <header className="no-print sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-paper px-4 md:px-6 lg:px-8">
      <Link href="/dashboard" aria-label="AKIBA, vue d'ensemble" className="lg:hidden">
        <LogoMark className="size-7" />
      </Link>
      <div ref={crumbRef} className="min-w-0 flex-1" />

      <button
        type="button"
        onClick={onOpenPalette}
        aria-label="Rechercher un client"
        aria-keyshortcuts="Control+K"
        className="flex h-9 items-center gap-2 rounded-control border border-control bg-paper px-3 text-ink-soft transition-colors hover:bg-canvas max-md:size-11 max-md:justify-center max-md:border-0 max-md:px-0 md:w-64"
      >
        <Search className="size-4 max-md:size-5" aria-hidden />
        <span className="max-md:hidden">Rechercher un client</span>
        <kbd className="ml-auto font-sans text-[12px] max-md:hidden">Ctrl K</kbd>
      </button>

      <Menu
        label="Menu du compte"
        trigger={({ open, toggle, id }) => (
          <button
            type="button"
            onClick={toggle}
            aria-expanded={open}
            aria-controls={id}
            aria-haspopup="menu"
            aria-label={`Compte de ${fullName(user) || user.email}`}
            className="flex h-10 items-center gap-2 rounded-control px-1.5 hover:bg-muted max-md:h-11"
          >
            <span className="grid size-8 place-items-center rounded-control bg-royal-wash text-[13px] font-semibold text-royal" aria-hidden>
              {initials(user)}
            </span>
            <span className="max-w-[170px] truncate font-medium max-md:hidden">{fullName(user) || user.email}</span>
            <ChevronDown className="size-4 text-ink-soft max-md:hidden" aria-hidden />
          </button>
        )}
      >
        {(close) => (
          <>
            <div className="border-b border-line px-3 pt-1 pb-2.5">
              <p className="font-medium">{fullName(user)}</p>
              <p className="text-[13px] text-ink-soft">
                {ROLE_LABEL[user.role]} · {user.email}
              </p>
            </div>
            <Link role="menuitem" href="/dashboard/profile" onClick={close} className={menuItemClass}>
              <UserRound className="size-4 text-ink-soft" aria-hidden /> Mon profil
            </Link>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                onLogout();
              }}
              className={menuItemClass}
            >
              <LogOut className="size-4 text-ink-soft" aria-hidden /> Se déconnecter
            </button>
          </>
        )}
      </Menu>
    </header>
  );
}
