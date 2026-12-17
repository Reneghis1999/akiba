import Link from "next/link";

import { Logo } from "@/components/brand/logo";

export function Footer() {
  return (
    <footer className="bg-night text-paper">
      <div className="mx-auto max-w-[1240px] px-5 py-14 md:px-8">
        <div className="flex flex-col justify-between gap-10 md:flex-row">
          <div>
            <Logo tone="mist" />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-mist/60">
              Plateforme interne de gestion des clients, des portefeuilles électroniques et des opérations de caisse.
            </p>
          </div>
          <nav aria-label="Pied de page" className="grid grid-cols-2 gap-x-14 gap-y-3 text-sm">
            <a href="#produit" className="text-mist/75 hover:text-paper">Produit</a>
            <a href="#fonctionnalites" className="text-mist/75 hover:text-paper">Fonctionnalités</a>
            <a href="#operations" className="text-mist/75 hover:text-paper">Opérations</a>
            <a href="#securite" className="text-mist/75 hover:text-paper">Sécurité</a>
            <Link href="/login" className="font-medium text-paper hover:text-mist">Connexion</Link>
          </nav>
        </div>
        <div className="mt-12 flex flex-col justify-between gap-2 border-t border-white/10 pt-6 text-[12.5px] text-night-muted sm:flex-row">
          <span>© {new Date().getFullYear()} AKIBA · Usage interne</span>
          <span className="font-mono">Montants en FCFA · Fuseau Africa/Lomé</span>
        </div>
      </div>
    </footer>
  );
}
