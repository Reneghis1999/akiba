"use client";

import { Badge } from "@/components/ui/badge";
import { DataList } from "@/components/ui/data-list";
import { PageHeader, SectionTitle } from "@/components/ui/page-header";
import { formatDateTime, fullName, initials, ROLE_LABEL } from "@/lib/format";
import { useSession } from "@/providers/session-provider";

export default function ProfilePage() {
  const user = useSession();
  return (
    <div>
      <PageHeader index="Compte" title="Mon profil" description="Informations du compte renvoyées par GET /api/v1/auth/me/." />
      <div className="grid gap-10 lg:grid-cols-12">
        <section className="rounded-[10px] bg-prune-deep p-7 text-warm-white lg:col-span-4">
          <span className="grid size-20 place-items-center rounded-full bg-sand font-display text-[28px] font-bold text-prune-deep">{initials(user)}</span>
          <h2 className="mt-5 text-[26px] leading-tight font-semibold">{fullName(user) || user.email}</h2>
          <p className="mt-1 text-[14px] text-sand/70">{user.email}</p>
          <Badge tone={user.role === "ADMIN" ? "signal" : "neutral"} className="mt-5 border-white/15 bg-white/10 text-warm-white">
            {ROLE_LABEL[user.role]}
          </Badge>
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
                { label: "Compte créé le", value: formatDateTime(user.created_at) },
                { label: "Dernière mise à jour", value: formatDateTime(user.updated_at) },
              ]}
            />
          </section>
          <section aria-labelledby="perms">
            <SectionTitle><span id="perms">Droits associés au rôle</span></SectionTitle>
            <ul className="space-y-2 text-[14px] leading-relaxed text-ink">
              {(user.role === "ADMIN"
                ? ["Consultation de tous les clients et de toutes les transactions", "Opérations sur tous les portefeuilles", "Accès à l'administration des agents"]
                : ["Consultation et gestion des clients que vous avez créés", "Opérations sur leurs portefeuilles", "Historique de vos propres opérations"]
              ).map((r) => (
                <li key={r} className="flex gap-3"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-signal" aria-hidden />{r}</li>
              ))}
            </ul>
            <p className="mt-4 text-[12.5px] text-ink-muted">La modification du mot de passe n&apos;est pas exposée par l&apos;API ; adressez-vous à un administrateur.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
