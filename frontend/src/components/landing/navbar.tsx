"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Menu as MenuIcon, X } from "lucide-react";

import { Logo } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/button";

const links = [
  { href: "#produit", label: "Produit" },
  { href: "#fonctionnalites", label: "Fonctionnalités" },
  { href: "#operations", label: "Opérations" },
  { href: "#securite", label: "Sécurité" },
];

export function Navbar() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-sand-light/90 backdrop-blur-[2px]">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-8 px-5 md:px-8">
        <Link href="/" aria-label="AKIBA — accueil">
          <Logo />
        </Link>
        <nav aria-label="Navigation principale" className="hidden items-center gap-7 md:flex">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="text-sm text-ink-muted transition-colors hover:text-prune">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="ml-auto hidden md:block">
          <ButtonLink href="/login" size="md">
            Accéder à AKIBA <ArrowUpRight className="size-4" aria-hidden />
          </ButtonLink>
        </div>
        <button
          className="ml-auto rounded p-2 text-prune md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
        >
          {open ? <X className="size-5" /> : <MenuIcon className="size-5" />}
        </button>
      </div>
      {open && (
        <nav id="mobile-nav" aria-label="Navigation mobile" className="border-t border-line bg-warm-white px-5 pb-5 md:hidden">
          {links.map((l) => (
            <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="block border-b border-line py-3.5 text-[15px] text-ink">
              {l.label}
            </a>
          ))}
          <ButtonLink href="/login" className="mt-4 w-full" size="lg">
            Accéder à AKIBA
          </ButtonLink>
        </nav>
      )}
    </header>
  );
}
