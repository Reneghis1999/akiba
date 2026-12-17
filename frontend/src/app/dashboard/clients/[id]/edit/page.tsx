"use client";

import { use } from "react";
import { useRouter } from "next/navigation";

import { ClientForm } from "@/components/clients/client-form";
import { PageHeader } from "@/components/ui/page-header";
import { SkeletonRows } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { useClient, useUpdateClient } from "@/hooks/queries";
import { fullName } from "@/lib/format";
import type { UpdateClientPayload } from "@/types/api";

export default function EditClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { notify } = useToast();
  const client = useClient(id);
  const update = useUpdateClient(id);

  if (client.isPending) return <SkeletonRows rows={8} />;
  if (client.isError) return <ErrorState error={client.error} onRetry={() => client.refetch()} />;

  const c = client.data;
  return (
    <div>
      <PageHeader
        index="02 — Registre · Modification"
        title={`Modifier ${fullName(c)}`}
        description="Les champs d'identité (sexe, date de naissance, pièce) sont verrouillés par le backend après la création."
        crumbs={[{ label: "Clients", href: "/dashboard/clients" }, { label: fullName(c), href: `/dashboard/clients/${id}` }, { label: "Modifier" }]}
      />
      <ClientForm
        key={c.updated_at}
        mode="edit"
        client={c}
        onCancel={() => router.push(`/dashboard/clients/${id}`)}
        onSubmit={async (payload) => {
          await update.mutateAsync(payload as UpdateClientPayload);
          notify({ tone: "success", title: "Modifications enregistrées" });
          router.push(`/dashboard/clients/${id}`);
        }}
      />
    </div>
  );
}
