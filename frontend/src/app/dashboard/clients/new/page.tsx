"use client";

import { useRouter } from "next/navigation";

import { ClientForm } from "@/components/clients/client-form";
import { useToast } from "@/components/ui/toast";
import { PageHeader } from "@/components/ui/page-header";
import { useCreateClient } from "@/hooks/queries";
import { fullName } from "@/lib/format";
import type { CreateClientPayload } from "@/types/api";

export default function NewClientPage() {
  const router = useRouter();
  const { notify } = useToast();
  const create = useCreateClient();

  return (
    <div>
      <PageHeader
        index="02 — Registre · Nouveau"
        title="Ouvrir un compte client"
        description="Saisissez l'identité et les coordonnées du client. Le portefeuille est créé par le serveur."
        crumbs={[{ label: "Clients", href: "/dashboard/clients" }, { label: "Nouveau client" }]}
      />
      <ClientForm
        mode="create"
        onCancel={() => router.push("/dashboard/clients")}
        onSubmit={async (payload) => {
          const client = await create.mutateAsync(payload as CreateClientPayload);
          notify({ tone: "success", title: "Client créé", description: `${fullName(client)} — wallet ouvert par le serveur.` });
          router.push(`/dashboard/clients/${client.id}?created=1`);
        }}
      />
    </div>
  );
}
