"use client";

import { Badge, StatusBadge } from "@/components/ui/badge";
import { DataList } from "@/components/ui/data-list";
import { PageHeader, SectionTitle } from "@/components/ui/page-header";
import { formatDateTime, fullName, initials, ROLE_LABEL } from "@/lib/format";
import { useSession } from "@/providers/session-provider";

export default function ProfilePage() {
  const user = useSession();
  return (
    <div>
      <PageHeader index="Compte" title="Mon profil" description="Informations de votre compte, en lecture seule. Les modifications passent par un administrateur." />
      <div className="grid gap-10 lg:grid-cols-12">
        <section className="rounded-[10px] bg-night p-7 text-paper lg:col-span-4">
          <span className="grid size-20 place-items-center rounded-full bg-mist font-display text-[28px] font-semibold text-night">{initials(user)}</span>
          <h2 className="mt-5 text-[26px] leading-tight font-semibold">{fullName(user) || user.email}</h2>
          <p className="mt-1 text-[14px] text-night-muted">{user.email}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Badge tone="neutral" className="border-night-line bg-white/10 text-paper">{ROLE_LABEL[user.role]}</Badge>
            <StatusBadge active={user.is_active} />
          </div>
        </section>
        <div className="space-y-8 lg:col-span-7 lg:col-start-6">
          <section aria-labelledby="account">
            <SectionTitle><span id="account">Compte</span></SectionTitle>
            <DataList
              items={[
                { label: "Prénom", value: user.first_name || "—" },
                { label: "Nom", value: user.last_name || "—" },
                { label: "Email", value: user.email },
                { label: "Rôle", value: ROLE_LABEL[user.role] },
                { label: "Identifiant", value: user.id, mono: true },
                { label: "Statut", value: user.is_active ? "Actif" : "Inactif" },
                { label: "Dernière connexion", value: user.last_login ? formatDateTime(user.last_login) : "—" },
                { label: "Compte créé le", value: formatDateTime(user.created_at) },
                { label: "Dernière mise à jour", value: formatDateTime(user.updated_at) },
              ]}
            />
          </section>
          <section aria-labelledby="perms">
            <SectionTitle><span id="perms">Droits associés au rôle</span></SectionTitle>
            <ul className="space-y-2 text-[14px] leading-relaxed text-ink">
              {(user.role === "ADMIN"
                ? ["Consultation de tous les clients et de toutes les transactions", "Dépôts et retraits sur tous les wallets", "Création, activation et désactivation des comptes agents"]
                : ["Consultation et gestion des clients que vous avez créés", "Opérations sur leurs portefeuilles", "Historique complet des opérations sur ces clients"]
              ).map((r) => (
                <li key={r} className="flex gap-3"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-emerald" aria-hidden />{r}</li>
              ))}
            </ul>
            <p className="mt-4 text-[12.5px] text-ink-muted">La modification du mot de passe n&apos;est pas exposée par l&apos;API ; adressez-vous à un administrateur.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
