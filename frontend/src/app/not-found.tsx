import type { Metadata } from "next";
import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page introuvable" };

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="w-full max-w-md">
        <Logo />
        <h1 className="mt-10 text-[28px] leading-tight font-semibold">Cette adresse ne mène à aucune page</h1>
        <p className="mt-2 text-ink-soft">Le lien est peut-être ancien ou incomplet.</p>
        <Link href="/dashboard" className={buttonClass("primary", "md", "mt-6")}>
          Revenir à la vue d&apos;ensemble
        </Link>
      </div>
    </main>
  );
}
