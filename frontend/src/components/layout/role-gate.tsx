"use client";

import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { useSession } from "@/providers/session-provider";
import type { UserRole } from "@/types/api";

/** Client-side role guard. The backend enforces the same rule on every endpoint. */
export function RoleGate({ roles, children }: { roles: UserRole[]; children: React.ReactNode }) {
  const user = useSession();
  if (roles.includes(user.role)) return <>{children}</>;
  return (
    <>
      <PageHeader title="Accès réservé aux administrateurs" description="Votre compte agent ne permet pas d'ouvrir cette page." crumbs={[{ label: "Accès réservé" }]} />
      <ButtonLink href="/dashboard" variant="outline">
        Revenir à la vue d&apos;ensemble
      </ButtonLink>
    </>
  );
}
