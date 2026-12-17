import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Logo } from "@/components/brand/logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Connexion" };

export default function LoginPage() {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="ledger-lines relative hidden flex-col justify-between overflow-hidden bg-prune-deep p-10 text-warm-white lg:flex">
        <Link href="/" aria-label="Retour à l'accueil">
          <Logo tone="sand" />
        </Link>
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-sand/60">Espace agents · Back-office</p>
          <p className="mt-5 font-display text-[56px] leading-[0.95] font-bold tracking-[-0.045em]">
            Ouvrez
            <br />
            le registre<span className="text-signal">.</span>
          </p>
          <p className="mt-6 max-w-sm text-[15px] leading-relaxed text-sand/65">
            Clients, portefeuilles et opérations de caisse. Les soldes affichés sont ceux du serveur, à chaque instant.
          </p>
        </div>
        <p className="font-mono text-[11px] text-sand/40">akiba — épargne, réserve de valeur</p>
      </aside>

      <main className="flex flex-col bg-warm-white">
        <div className="flex items-center justify-between px-6 py-5 lg:hidden">
          <Link href="/" aria-label="Retour à l'accueil">
            <Logo />
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-6 pb-16 lg:px-16">
          <div className="w-full max-w-[400px]">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-signal">Connexion</p>
            <h1 className="mt-3 text-[34px] leading-tight font-semibold text-prune-deep">Bon retour.</h1>
            <p className="mt-2 text-[15px] text-ink-muted">Identifiez-vous avec le compte fourni par votre administrateur.</p>
            <Suspense fallback={<div className="mt-8 h-64" />}>
              <LoginForm />
            </Suspense>
          </div>
        </div>
      </main>
    </div>
  );
}
