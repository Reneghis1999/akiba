import { ArrowRight, ArrowUpRight, Command, Search } from "lucide-react";

import { ButtonLink } from "@/components/ui/button";

const steps = [
  { n: "01", title: "Client enregistré", note: "Identité, coordonnées, pièce" },
  { n: "02", title: "Wallet ouvert", note: "Créé par le backend · 0 FCFA" },
  { n: "03", title: "Dépôt ou retrait", note: "Validé par Django, jamais par le navigateur" },
  { n: "04", title: "Reçu émis", note: "Référence unique, imprimable" },
];

/** Hero — an editorial headline set against a composition of real AKIBA interface pieces. */
export function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-line">
      <div className="mx-auto grid max-w-[1240px] gap-12 px-5 pt-14 pb-16 md:px-8 lg:grid-cols-12 lg:gap-8 lg:pt-20 lg:pb-24">
        <div className="lg:col-span-7">
          <p className="mb-6 inline-flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.22em] text-prune">
            <span className="h-px w-8 bg-signal" aria-hidden />
            Back-office fintech · FCFA
          </p>
          <h1 className="text-[44px] leading-[0.95] font-bold tracking-[-0.045em] text-prune-deep sm:text-[64px] lg:text-[86px]">
            Chaque opération,
            <br />
            <span className="text-signal">à sa place.</span>
          </h1>
          <p className="mt-7 max-w-xl text-[17px] leading-relaxed text-ink-muted">
            AKIBA réunit clients, portefeuilles électroniques, dépôts, retraits et reçus dans un seul espace de travail pour
            vos agents. Les soldes viennent du serveur. Les opérations sont confirmées. Les traces restent.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <ButtonLink href="/login" size="lg">
              Accéder à AKIBA <ArrowUpRight className="size-4" aria-hidden />
            </ButtonLink>
            <a href="#produit" className="group inline-flex h-12 items-center gap-2 px-2 text-[15px] font-medium text-prune">
              Voir le parcours
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </a>
          </div>
        </div>

        {/* Composition built from interface parts */}
        <div className="relative lg:col-span-5" aria-hidden>
          <div className="relative mb-44 ml-auto max-w-[460px]">
            {/* Ledger panel */}
            <div className="relative rounded-[10px] bg-prune-deep p-6 pb-8 text-warm-white">
              <div className="mb-6 flex items-center justify-between">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-sand/70">Parcours opérateur</span>
                <span className="size-2 rounded-full bg-signal" />
              </div>
              <ol className="space-y-0">
                {steps.map((s, i) => (
                  <li key={s.n} className="grid grid-cols-[40px_1fr] gap-3 border-t border-white/10 py-3.5 first:border-t-0">
                    <span className={`font-mono text-xs ${i === 2 ? "text-signal" : "text-sand/50"}`}>{s.n}</span>
                    <span>
                      <span className="block font-display text-[17px] font-semibold tracking-tight">{s.title}</span>
                      <span className="block text-[12.5px] text-sand/60">{s.note}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Receipt slip */}
            <div className="absolute -bottom-40 -left-4 w-[78%] rotate-[-2.5deg] rounded-[6px] bg-warm-white shadow-[0_18px_40px_-24px_rgba(48,32,42,0.55)] sm:-left-10">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <span className="font-display text-[15px] font-bold tracking-[-0.04em] text-prune">akiba</span>
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted">Reçu · Dépôt</span>
              </div>
              <div className="space-y-2 px-4 py-3.5">
                {["Référence", "Client", "Montant", "Agent"].map((l) => (
                  <div key={l} className="flex items-center gap-3 text-[11.5px]">
                    <span className="w-16 text-ink-muted">{l}</span>
                    <span className="h-px flex-1 border-b border-dashed border-line" />
                  </div>
                ))}
              </div>
              <div className="perforation h-3" />
            </div>

            {/* Command search pill */}
            <div className="absolute -top-5 right-4 flex items-center gap-2 rounded-[6px] border border-line bg-warm-white px-3 py-2 text-[12px] text-ink-muted shadow-[0_10px_24px_-18px_rgba(48,32,42,0.6)]">
              <Search className="size-3.5" />
              Nom ou téléphone
              <span className="ml-2 inline-flex items-center gap-0.5 rounded border border-line bg-sand-light px-1.5 py-px font-mono text-[10px]">
                <Command className="size-2.5" />K
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-line bg-sand">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-baseline gap-x-6 gap-y-1 px-5 py-4 md:px-8">
          <span className="font-display text-xl font-bold tracking-[-0.04em] text-prune-deep">akiba</span>
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-prune/70">swahili · nom</span>
          <span className="text-[15px] text-prune-deep">épargne ; réserve de valeur mise de côté.</span>
        </div>
      </div>
    </section>
  );
}
