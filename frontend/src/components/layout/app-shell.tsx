"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, Menu as MenuIcon } from "lucide-react";

import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/overlay";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { useCurrentUser } from "@/hooks/queries";
import { logout } from "@/lib/auth";
import { clearRecent } from "@/lib/recent-clients";
import { SessionProvider } from "@/providers/session-provider";
import { FirstPassword } from "@/components/account/first-password";
import { CommandPalette } from "./command-palette";
import { IdleGuard } from "./idle-guard";
import { Account, BottomBar, COVER, MainNav, MobileBar, Sidebar } from "./sidebar";

const PAGE = "mx-auto w-full max-w-[1400px] px-4 pt-6 pb-24 outline-none md:px-6 lg:px-10 lg:pt-8 lg:pb-14 print:max-w-none print:p-0";

export function AppShell({ children }: { children: React.ReactNode }) {
  const me = useCurrentUser();
  const router = useRouter();
  const qc = useQueryClient();
  const { notify } = useToast();
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);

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
    if (!(await logout())) {
      notify({ tone: "error", title: "Déconnexion impossible", description: "Votre session est encore ouverte. Vérifiez le réseau, puis réessayez." });
      return;
    }
    clearRecent();
    qc.clear();
    router.replace("/login");
    router.refresh();
  }, [notify, qc, router]);

  const onIdle = useCallback(async () => {
    await logout();
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    // Full reload on purpose: nothing of the session stays in memory on a shared workstation.
    window.location.replace(`/login?next=${next}&idle=1`);
  }, []);

  if (me.isPending) {
    return (
      <div className="min-h-dvh lg:pl-[232px]" aria-busy="true">
        <div className={COVER}>
          <div className="flex h-16 items-center px-6">
            <Logo inverse />
          </div>
        </div>
        <div className="h-14 bg-royal lg:hidden" />
        <div className={PAGE} role="status" aria-label="Chargement de votre espace">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="mt-8 h-32 w-full" />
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

  const idleGuard = <IdleGuard onIdle={onIdle} onLogout={onLogout} />;

  if (me.data.must_change_password) {
    return (
      <>
        <FirstPassword user={me.data} onLogout={onLogout} />
        {idleGuard}
      </>
    );
  }

  return (
    <SessionProvider user={me.data}>
      <a href="#contenu" className="sr-only z-[95] rounded-control bg-ink px-4 py-2 text-paper focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Aller au contenu
      </a>
      <Sidebar onLogout={onLogout} onOpenPalette={openPalette} />
      <div className="min-h-dvh lg:pl-[232px] print:pl-0">
        <MobileBar onOpenPalette={openPalette} />
        <main id="contenu" tabIndex={-1} className={PAGE}>
          {children}
        </main>
      </div>

      <BottomBar onOpenMenu={() => setDrawer(true)} menuIcon={MenuIcon} />
      <Drawer open={drawer} onClose={() => setDrawer(false)} title="Menu" footer={<Account onLogout={onLogout} />}>
        <MainNav onNavigate={() => setDrawer(false)} />
      </Drawer>
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
      {idleGuard}
    </SessionProvider>
  );
}
