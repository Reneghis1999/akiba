"use client";

import { OwnPasswordForm } from "@/components/account/own-password-form";
import { RoleBadge } from "@/components/ui/badge";
import { DataList } from "@/components/ui/data-list";
import { PageHeader, Panel } from "@/components/ui/page-header";
import { useToast } from "@/components/ui/toast";
import { formatDateLong, formatDateTime } from "@/lib/format";
import { useSession } from "@/providers/session-provider";

export default function ProfilePage() {
  const user = useSession();
  const { notify } = useToast();
  return (
    <div className="max-w-[720px]">
      <PageHeader title="Profil" crumbs={[{ label: "Profil" }]} description={user.role === "ADMIN" ? "Votre nom et votre email se modifient depuis votre fiche, dans Agents." : "Pour corriger une information, adressez-vous à un administrateur."} />
      <Panel>
        <DataList
          items={[
            { label: "Prénom", value: user.first_name },
            { label: "Nom", value: user.last_name },
            { label: "Email", value: user.email },
            { label: "Rôle", value: <RoleBadge role={user.role} /> },
            { label: "Dernière connexion", value: user.last_login ? formatDateTime(user.last_login) : "—" },
            { label: "Compte créé le", value: formatDateLong(new Date(user.created_at)) },
            { label: "Identifiant", value: user.id, mono: true },
          ]}
        />
      </Panel>
      <Panel title="Changer mon mot de passe" className="mt-10" bodyClassName="pt-5">
        <div className="max-w-[400px]">
          <OwnPasswordForm
            email={user.email}
            submitLabel="Changer le mot de passe"
            onDone={() => notify({ tone: "success", title: "Mot de passe changé", description: "Vos autres sessions sont fermées." })}
          />
        </div>
      </Panel>
    </div>
  );
}
