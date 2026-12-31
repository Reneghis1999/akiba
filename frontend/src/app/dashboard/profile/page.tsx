"use client";

import { RoleBadge, StatusBadge } from "@/components/ui/badge";
import { DataList } from "@/components/ui/data-list";
import { PageHeader, Panel } from "@/components/ui/page-header";
import { formatDateLong } from "@/lib/format";
import { useSession } from "@/providers/session-provider";

export default function ProfilePage() {
  const user = useSession();
  return (
    <div className="max-w-[720px]">
      <PageHeader title="Profil" crumbs={[{ label: "Profil" }]} description={user.role === "ADMIN" ? "Votre nom et votre email se modifient depuis votre fiche, dans Agents." : "Pour corriger une information, adressez-vous à un administrateur."} />
      <Panel bodyClassName="px-4 py-1 md:px-6">
        <DataList
          items={[
            { label: "Prénom", value: user.first_name },
            { label: "Nom", value: user.last_name },
            { label: "Email", value: user.email },
            { label: "Rôle", value: <RoleBadge role={user.role} /> },
            { label: "Statut", value: <StatusBadge active={user.is_active} /> },
            { label: "Compte créé le", value: formatDateLong(new Date(user.created_at)) },
            { label: "Identifiant", value: user.id, mono: true },
          ]}
        />
      </Panel>
    </div>
  );
}
