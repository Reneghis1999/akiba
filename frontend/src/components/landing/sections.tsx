import { ArrowUpRight, FileText, KeyRound, Lock, ScrollText, ShieldCheck, UserCheck, Zap } from "lucide-react";

import { ButtonLink } from "@/components/ui/button";

const journey = [
  "Connexion de l'agent",
  "Espace de travail",
  "Tableau de bord",
  "Création du client",
  "Wallet créé par le backend",
  "Solde initial : 0 FCFA",
  "Dépôt ou retrait",
  "Validation serveur",
  "Historique actualisé",
  "Tableau de bord à jour",
];

export function Presentation() {
  return (
    <section id="produit" className="scroll-mt-20 border-b border-line">
      <div className="mx-auto grid max-w-[1240px] gap-10 px-5 py-20 md:px-8 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-signal">01 — Le produit</p>
          <h2 className="mt-4 text-[34px] leading-[1.02] font-semibold text-prune-deep md:text-[42px]">
            Un back-office, pas une vitrine.
          </h2>
        </div>
        <div className="lg:col-span-7 lg:col-start-6">
          <p className="text-[17px] leading-relaxed text-ink">
            AKIBA est l&apos;outil interne des entreprises fintech et de leurs agents. Il sert à tenir le registre : qui est le
            client, quel est son portefeuille, quelles opérations ont été passées, par qui et quand.
          </p>
          <p className="mt-4 text-[15px] leading-relaxed text-ink-muted">
            AKIBA ne simule ni paiement bancaire ni Mobile Money. Il enregistre des opérations de caisse que le backend valide, puis
            restitue l&apos;information de façon lisible et imprimable.
          </p>
        </div>

        <ol className="grid gap-px overflow-hidden rounded-[8px] border border-line bg-line sm:grid-cols-2 lg:col-span-12 lg:grid-cols-5">
          {journey.map((step, i) => (
            <li key={step} className="flex min-h-28 flex-col justify-between bg-warm-white p-4">
              <span className={`font-mono text-[11px] ${i === 6 ? "text-signal" : "text-ink-muted"}`}>{String(i + 1).padStart(2, "0")}</span>
              <span className="font-display text-[16px] leading-snug font-semibold text-prune-deep">{step}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const features = [
  { name: "Clients", text: "Fiche d'identité complète, coordonnées, pièce, statut et agent créateur. Recherche par nom, téléphone, email ou numéro de pièce.", tag: "/clients" },
  { name: "Portefeuilles", text: "Un wallet par client, ouvert automatiquement par le backend. Solde et historique consultables, jamais modifiables à la main.", tag: "/wallets" },
  { name: "Dépôts & retraits", text: "Parcours guidé : client, solde, montant, récapitulatif, confirmation explicite. Contrôle du solde avant chaque retrait.", tag: "/transactions" },
  { name: "Historique", text: "Toutes les opérations filtrables par type et par client. Les transactions ne se modifient pas et ne se suppriment pas.", tag: "/transactions" },
  { name: "Tableau de bord", text: "Solde total, clients, wallets, dépôts et retraits du jour, activité récente — directement issus de l'API.", tag: "/dashboard" },
  { name: "AKIBA Express", text: "Le mode opérateur : Ctrl + K, un nom ou un numéro, le solde à l'écran et l'opération en trois gestes, confirmation comprise.", tag: "Ctrl K", accent: true },
  { name: "AKIBA Documents", text: "Reçus de transaction imprimables et exportables en PDF, relevés de portefeuille par période avec export CSV.", tag: "PDF · CSV", accent: true },
  { name: "Administration", text: "Espace réservé aux administrateurs pour la gestion des agents, dès que le backend expose les routes correspondantes.", tag: "ADMIN" },
];

export function Features() {
  return (
    <section id="fonctionnalites" className="scroll-mt-20 border-b border-line bg-warm-white">
      <div className="mx-auto max-w-[1240px] px-5 py-20 md:px-8">
        <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-signal">02 — Fonctionnalités</p>
            <h2 className="mt-4 max-w-xl text-[34px] leading-[1.02] font-semibold text-prune-deep md:text-[42px]">
              Tout le registre, rien de décoratif.
            </h2>
          </div>
          <p className="max-w-sm text-[15px] text-ink-muted">Huit modules, une seule logique : le serveur décide, l&apos;interface explique.</p>
        </div>
        <ul className="border-t border-prune-deep">
          {features.map((f, i) => (
            <li key={f.name} className="group grid gap-2 border-b border-line py-6 md:grid-cols-12 md:gap-6">
              <span className="font-mono text-xs text-ink-muted md:col-span-1">{String(i + 1).padStart(2, "0")}</span>
              <h3 className={`text-[22px] font-semibold md:col-span-3 ${f.accent ? "text-signal" : "text-prune-deep"}`}>{f.name}</h3>
              <p className="text-[15px] leading-relaxed text-ink md:col-span-6">{f.text}</p>
              <span className="md:col-span-2 md:text-right">
                <span className="inline-block rounded-[4px] border border-line px-2 py-1 font-mono text-[11px] text-prune">{f.tag}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const advantages = [
  { icon: Zap, title: "Moins de gestes", text: "Recherche instantanée au clavier, solde affiché d'emblée, montant, récapitulatif, confirmation. L'agent ne quitte pas son poste." },
  { icon: ShieldCheck, title: "Aucun calcul de solde côté navigateur", text: "Le solde affiché est celui que renvoie Django. Après chaque opération, wallet, historique et tableau de bord sont relus." },
  { icon: ScrollText, title: "Une trace pour chaque franc", text: "Référence, date, heure, type, montant et agent. Reçus et relevés reprennent uniquement ce que le backend fournit." },
];

export function Advantages() {
  return (
    <section id="operations" className="scroll-mt-20 bg-prune text-warm-white">
      <div className="mx-auto max-w-[1240px] px-5 py-20 md:px-8">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-sand/70">03 — Avantages opérationnels</p>
        <h2 className="mt-4 max-w-2xl text-[34px] leading-[1.02] font-semibold md:text-[42px]">Pensé pour le guichet, pas pour la démo.</h2>
        <div className="mt-12 grid gap-10 md:grid-cols-3 md:gap-0">
          {advantages.map(({ icon: Icon, title, text }, i) => (
            <div key={title} className={`md:px-8 ${i > 0 ? "md:border-l md:border-white/15" : "md:pl-0"}`}>
              <Icon className="size-5 text-signal" aria-hidden />
              <h3 className="mt-5 text-xl font-semibold">{title}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-sand/75">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const security = [
  { icon: KeyRound, title: "Jetons hors de portée du JavaScript", text: "Les jetons JWT sont conservés dans des cookies httpOnly ; le navigateur ne les lit jamais." },
  { icon: UserCheck, title: "Rôles ADMIN et AGENT", text: "Chaque agent ne voit que ses clients et ses opérations ; l'administration est réservée aux administrateurs." },
  { icon: Lock, title: "Validation finale côté serveur", text: "Montant, solde suffisant, droits d'accès : le backend tranche, l'interface prévient." },
  { icon: FileText, title: "Opérations immuables", text: "Une transaction enregistrée ne peut être ni modifiée ni supprimée depuis l'interface." },
];

export function Security() {
  return (
    <section id="securite" className="scroll-mt-20 border-b border-line">
      <div className="mx-auto grid max-w-[1240px] gap-12 px-5 py-20 md:px-8 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-signal">04 — Sécurité</p>
          <h2 className="mt-4 text-[34px] leading-[1.02] font-semibold text-prune-deep md:text-[42px]">La confiance se prouve à chaque écran.</h2>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-ink-muted">
            Sessions expirées détectées, double clic neutralisé, confirmation obligatoire avant toute opération financière.
          </p>
          <ButtonLink href="/login" size="lg" className="mt-8">
            Accéder à AKIBA <ArrowUpRight className="size-4" aria-hidden />
          </ButtonLink>
        </div>
        <dl className="grid gap-px overflow-hidden rounded-[8px] border border-line bg-line sm:grid-cols-2 lg:col-span-7">
          {security.map(({ icon: Icon, title, text }) => (
            <div key={title} className="bg-warm-white p-6">
              <Icon className="size-5 text-prune" aria-hidden />
              <dt className="mt-4 font-display text-[17px] font-semibold text-prune-deep">{title}</dt>
              <dd className="mt-2 text-[14px] leading-relaxed text-ink-muted">{text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
