import type { Metadata } from "next";
import { Suspense } from "react";

import { Logo } from "@/components/brand/logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Connexion" };

export default function LoginPage() {
  return (
    <div className="grid min-h-dvh max-lg:grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,1.1fr)_minmax(460px,1fr)]">
      {/* The AKIBA mark at wall size: the crossbar of the A is the coin slot. */}
      <div className="on-royal relative flex h-36 flex-col justify-between overflow-hidden bg-royal p-6 text-paper sm:h-44 lg:h-auto lg:p-12">
        <svg viewBox="0 0 640 760" preserveAspectRatio="xMaxYMax slice" aria-hidden className="absolute inset-y-0 right-0 h-full w-1/2 lg:w-full">
          <path d="M70 800 350 130l280 670" fill="none" stroke="var(--royal-deep)" strokeWidth="112" />
          <rect x="196" y="520" width="308" height="58" fill="var(--gold)" />
        </svg>
        <div className="relative">
          <Logo inverse />
        </div>
        <p className="relative max-w-[15ch] text-[20px] leading-tight font-semibold lg:text-[28px]">Le guichet des wallets clients</p>
      </div>

      <main className="flex items-start justify-center px-4 py-10 sm:px-8 lg:items-center">
        <div className="w-full max-w-[380px]">
          <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.01em]">Connexion</h1>
          <p className="mt-1.5 text-ink-soft">Avec le compte remis par votre administrateur.</p>
          <Suspense fallback={<div className="h-72" />}>
            <LoginForm />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
