import Link from "next/link";

import { Logo } from "@/components/brand/logo";

export function Footer() {
  return (
    <footer className="bg-prune-deep text-warm-white">
      <div className="mx-auto max-w-[1240px] px-5 py-14 md:px-8">
        <div className="flex flex-col justify-between gap-10 md:flex-row">
          <div>
            <Logo tone="sand" />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-sand/60">
              Plateforme interne de gestion des clients, des portefeuilles électroniques et des opérations de caisse.
            </p>
          </div>
          <nav aria-label="Pied de page" className="grid grid-cols-2 gap-x-14 gap-y-3 text-sm">
            <a href="#produit" className="text-sand/75 hover:text-warm-white">Produit</a>
            <a href="#fonctionnalites" className="text-sand/75 hover:text-warm-white">Fonctionnalités</a>
            <a href="#operations" className="text-sand/75 hover:text-warm-white">Opérations</a>
            <a href="#securite" className="text-sand/75 hover:text-warm-white">Sécurité</a>
            <Link href="/login" className="font-medium text-warm-white hover:text-sand">Connexion</Link>
          </nav>
        </div>
        <div className="mt-12 flex flex-col justify-between gap-2 border-t border-white/10 pt-6 text-[12.5px] text-sand/50 sm:flex-row">
          <span>© {new Date().getFullYear()} AKIBA · Usage interne</span>
          <span className="font-mono">Montants en FCFA · Fuseau Africa/Lomé</span>
        </div>
      </div>
    </footer>
  );
}
