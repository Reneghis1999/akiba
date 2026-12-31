"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, Menu as MenuIcon } from "lucide-react";

import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/overlay";
import { CrumbSlotProvider } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { useCurrentUser } from "@/hooks/queries";
import { logout } from "@/lib/auth";
import { clearRecent } from "@/lib/recent-clients";
import { SessionProvider } from "@/providers/session-provider";
import { CommandPalette } from "./command-palette";
import { BottomBar, MainNav } from "./sidebar";
import { TopBar } from "./top-bar";

const RAIL = "no-print fixed inset-y-0 left-0 z-30 hidden w-[232px] flex-col border-r border-line bg-rail lg:flex";

export function AppShell({ children }: { children: React.ReactNode }) {
  const me = useCurrentUser();
  const router = useRouter();
  const qc = useQueryClient();
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);
  const [crumbSlot, setCrumbSlot] = useState<HTMLElement | null>(null);

  const openPalette = useCallback(() => setPalette(true), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const onLogout = useCallback(async () => {
    await logout();
    clearRecent();
    qc.clear();
    router.replace("/login");
    router.refresh();
  }, [qc, router]);

  if (me.isPending) {
    return (
      <div className="min-h-dvh lg:pl-[232px]" aria-busy="true">
        <div className={RAIL}>
          <div className="flex h-14 items-center px-6">
            <Logo />
          </div>
        </div>
        <div className="h-14 border-b border-line bg-paper" />
        <div className="p-4 md:p-6 lg:p-8" role="status" aria-label="Chargement de votre espace">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="mt-6 h-36 w-full max-w-[1360px]" />
        </div>
      </div>
    );
  }

  if (me.isError || !me.data) {
    return (
      <div className="grid min-h-dvh place-items-center p-6">
        <div className="w-full max-w-lg">
          <Logo className="mb-6" />
          <ErrorState error={me.error} onRetry={() => me.refetch()} />
          <Button variant="outline" className="mt-4" onClick={onLogout}>
            <LogOut className="size-4" aria-hidden /> Se déconnecter
          </Button>
        </div>
      </div>
    );
  }

  return (
    <SessionProvider user={me.data}>
      <CrumbSlotProvider value={crumbSlot}>
        <a href="#contenu" className="sr-only z-[95] rounded-control bg-ink px-4 py-2 text-paper focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
          Aller au contenu
        </a>
        <div className="min-h-dvh lg:pl-[232px] print:pl-0">
          <aside className={RAIL}>
            <Link href="/dashboard" aria-label="AKIBA, vue d'ensemble" className="flex h-14 shrink-0 items-center px-6">
              <Logo />
            </Link>
            <div className="scroll-thin flex-1 overflow-y-auto">
              <MainNav />
            </div>
          </aside>

          <TopBar onLogout={onLogout} onOpenPalette={openPalette} crumbRef={setCrumbSlot} />

          <main id="contenu" tabIndex={-1} className="mx-auto w-full max-w-[1424px] px-4 pt-5 pb-24 outline-none md:px-6 lg:px-8 lg:pt-7 lg:pb-12 print:max-w-none print:p-0">
            {children}
          </main>
        </div>

        <BottomBar onOpenMenu={() => setDrawer(true)} menuIcon={MenuIcon} />
        <Drawer open={drawer} onClose={() => setDrawer(false)} title="Menu">
          <MainNav onNavigate={() => setDrawer(false)} />
          <div className="border-t border-line-strong p-3">
            <Button variant="ghost" className="w-full justify-start" onClick={onLogout}>
              <LogOut className="size-4" aria-hidden /> Se déconnecter
            </Button>
          </div>
        </Drawer>
        <CommandPalette open={palette} onClose={() => setPalette(false)} />
      </CrumbSlotProvider>
    </SessionProvider>
  );
}
