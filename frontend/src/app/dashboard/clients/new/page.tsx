"use client";

import { useRouter } from "next/navigation";

import { ClientForm } from "@/components/clients/client-form";
import { PageHeader } from "@/components/ui/page-header";
import { useToast } from "@/components/ui/toast";
import { useCreateClient } from "@/hooks/queries";
import type { CreateClientPayload } from "@/types/api";

export default function NewClientPage() {
  const router = useRouter();
  const { notify } = useToast();
  const create = useCreateClient();

  return (
    <>
      <PageHeader title="Nouveau client" crumbs={[{ label: "Clients", href: "/dashboard/clients" }, { label: "Nouveau client" }]} />
      <ClientForm
        mode="create"
        onCancel={() => router.push("/dashboard/clients")}
        onSubmit={async (payload) => {
          const client = await create.mutateAsync(payload as CreateClientPayload);
          notify({ tone: "success", title: "Client créé", description: `Le wallet de ${client.full_name} est ouvert.` });
          router.push(`/dashboard/clients/${client.id}`);
        }}
      />
    </>
  );
}
