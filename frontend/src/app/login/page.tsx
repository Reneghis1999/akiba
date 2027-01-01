import type { Metadata } from "next";
import { Suspense } from "react";

import { Logo } from "@/components/brand/logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Connexion" };

/**
 * The register, closed. The blue spine is the navigation of the application: it stays
 * in place once signed in. The form is the label stuck on the cover.
 */
export default function LoginPage() {
  return (
    <div className="on-royal relative min-h-dvh overflow-hidden bg-royal-deep text-paper lg:pl-[232px]">
      {/* The AKIBA mark embossed in the cover: the crossbar of the A is the coin slot. It always starts right of the help text. */}
      <svg viewBox="5.5 3 21 20.5" aria-hidden className="absolute bottom-0 left-[max(calc(744px+clamp(40px,7vw,112px)-18.4dvh),calc(100vw-80dvh))] h-[84dvh] max-lg:hidden">
        <path d="M8 24.5 16 7l8 17.5" fill="none" stroke="var(--royal)" strokeWidth="3.4" strokeLinecap="square" />
        <rect x="10" y="17.6" width="12" height="2.2" fill="var(--gold)" />
      </svg>

      <header className="relative flex h-14 items-center bg-royal px-4 lg:absolute lg:inset-y-0 lg:left-0 lg:h-auto lg:w-[232px] lg:flex-col lg:items-start lg:justify-between lg:px-6 lg:pt-[18px] lg:pb-5">
        <Logo inverse />
        <p className="text-[13px] text-sky max-lg:ml-auto">
          Application interne
          <span className="max-lg:hidden">
            <br />
            Accès réservé au personnel
          </span>
        </p>
      </header>

      <main className="relative flex min-h-[calc(100dvh-56px)] flex-col px-4 py-6 sm:items-center sm:py-12 lg:min-h-dvh lg:items-start lg:justify-center lg:pl-[clamp(40px,7vw,112px)]">
        <div className="w-full sm:max-w-[440px]">
          <div className="on-paper rounded-panel bg-paper p-2 text-ink">
            <div className="rounded-control border border-royal px-5 py-6 sm:px-8 sm:py-8">
              <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.01em]">Connexion</h1>
              <p className="mt-1 text-ink-soft">Utilisez votre compte AKIBA.</p>
              <Suspense fallback={<div className="h-72" />}>
                <LoginForm />
              </Suspense>
            </div>
          </div>

          <dl className="mt-6 grid gap-4 px-1 text-[13px] text-sky sm:grid-cols-2 sm:gap-6">
            <div>
              <dt className="font-medium text-paper">Première connexion</dt>
              <dd className="mt-0.5">Un administrateur crée votre compte et vous remet l&apos;email et le mot de passe.</dd>
            </div>
            <div>
              <dt className="font-medium text-paper">Mot de passe oublié</dt>
              <dd className="mt-0.5">Un administrateur vous en donne un nouveau depuis la page Agents.</dd>
            </div>
          </dl>
        </div>
      </main>
    </div>
  );
}
