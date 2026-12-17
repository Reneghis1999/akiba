import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-sand-light p-6">
      <div className="max-w-md">
        <Logo />
        <p className="mt-10 font-mono text-[11px] uppercase tracking-[0.22em] text-signal">Erreur 404</p>
        <h1 className="mt-3 text-[40px] leading-tight font-bold text-prune-deep">Cette page n&apos;est pas au registre.</h1>
        <div className="mt-8 flex gap-2">
          <Link href="/dashboard" className={buttonClass("primary")}>Tableau de bord</Link>
          <Link href="/" className={buttonClass("outline")}>Accueil</Link>
        </div>
      </div>
    </main>
  );
}
