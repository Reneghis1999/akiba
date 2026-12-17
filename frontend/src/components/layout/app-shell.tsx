"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, Menu as MenuIcon, Search } from "lucide-react";

import { Logo, LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/overlay";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { useCurrentUser } from "@/hooks/queries";
import { logout } from "@/lib/auth";
import { clearRecent } from "@/lib/recent-clients";
import { SessionProvider } from "@/providers/session-provider";
import { CommandPalette } from "./command-palette";
import { SidebarContent } from "./sidebar";
import { TopBar } from "./top-bar";

export function AppShell({ children }: { children: React.ReactNode }) {
  const me = useCurrentUser();
  const router = useRouter();
  const qc = useQueryClient();
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);

  const openPalette = useCallback(() => {
    setDrawer(false);
    setPalette(true);
  }, []);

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
      <div className="flex min-h-dvh" aria-busy="true">
        <div className="hidden w-[264px] bg-night lg:block" />
        <div className="flex-1 p-8">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="mt-6 h-40 w-full max-w-3xl" />
        </div>
      </div>
    );
  }

  if (me.isError || !me.data) {
    return (
      <div className="grid min-h-dvh place-items-center bg-canvas p-6">
        <div className="w-full max-w-lg">
          <Logo className="mb-6" />
          <ErrorState error={me.error} onRetry={() => me.refetch()} />
          <p className="mt-4 text-[13px] text-ink-muted">
            Le profil est lu sur <code className="font-mono text-graphite">GET /api/v1/auth/me/</code>. Sans lui, AKIBA ne peut pas déterminer
            votre rôle.
          </p>
          <Button variant="outline" className="mt-5" onClick={onLogout}>
            <LogOut className="size-4" aria-hidden /> Se déconnecter
          </Button>
        </div>
      </div>
    );
  }

  return (
    <SessionProvider user={me.data}>
      <div className="min-h-dvh lg:pl-[264px] print:pl-0">
        <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-[264px] bg-night lg:block">
          <SidebarContent onOpenPalette={openPalette} onLogout={onLogout} />
        </aside>

        <header className="no-print sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-paper/95 px-4 lg:hidden">
          <button onClick={() => setDrawer(true)} className="-ml-1 rounded p-2 text-graphite" aria-label="Ouvrir la navigation">
            <MenuIcon className="size-5" />
          </button>
          <Link href="/dashboard" aria-label="Tableau de bord" className="flex items-center gap-2">
            <LogoMark className="size-7" />
            <span className="font-display text-lg font-bold tracking-[-0.045em] text-graphite">akiba</span>
          </Link>
          <button onClick={openPalette} className="ml-auto rounded p-2 text-graphite" aria-label="Recherche rapide">
            <Search className="size-5" />
          </button>
        </header>

        <TopBar onLogout={onLogout} />

        <Drawer open={drawer} onClose={() => setDrawer(false)} title="Navigation" side="left" tone="graphite" className="w-[min(88%,300px)] [&>div:first-child]:hidden">
          <SidebarContent onNavigate={() => setDrawer(false)} onOpenPalette={openPalette} onLogout={onLogout} />
        </Drawer>

        <main id="contenu" className="mx-auto w-full max-w-[1280px] px-4 pt-6 pb-16 sm:px-6 lg:px-10 lg:pt-8 print:max-w-none print:p-0">
          {children}
        </main>
      </div>
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
    </SessionProvider>
  );
}
