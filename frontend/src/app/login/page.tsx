import type { Metadata } from "next";
import { Suspense } from "react";
import { ShieldCheck } from "lucide-react";

import { LogoMark } from "@/components/brand/logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Connexion" };

export default function LoginPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <header className="flex h-14 items-center gap-3 border-b border-night-line bg-night px-5 text-paper">
        <LogoMark className="size-7" tone="mist" />
        <span className="text-[15px] font-semibold">AKIBA</span>
        <span className="h-4 w-px bg-night-line" aria-hidden />
        <span className="text-[13px] text-night-muted">Back-office interne</span>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-[420px]">
          <div className="rounded-[var(--radius-md)] border border-line bg-paper p-7 sm:p-8">
            <h1 className="text-[20px] font-semibold text-ink">Connexion</h1>
            <p className="mt-1 text-[13.5px] text-ink-muted">Utilisez le compte fourni par votre administrateur.</p>
            <Suspense fallback={<div className="mt-6 h-64" />}>
              <LoginForm />
            </Suspense>
          </div>
          <p className="mt-4 flex items-start gap-2 px-1 text-[12px] leading-relaxed text-ink-muted">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-emerald" aria-hidden />
            Accès réservé au personnel AKIBA autorisé. Les connexions et les opérations sont enregistrées.
          </p>
        </div>
      </main>

      <footer className="px-5 py-4 text-center text-[11.5px] text-ink-muted">AKIBA · usage interne</footer>
    </div>
  );
}
