"use client";

import { Lock } from "lucide-react";

import { ButtonLink } from "@/components/ui/button";
import { useSession } from "@/providers/session-provider";
import type { UserRole } from "@/types/api";

/** Client-side role guard. The backend enforces the same rule on every endpoint. */
export function RoleGate({ roles, children }: { roles: UserRole[]; children: React.ReactNode }) {
  const user = useSession();
  if (roles.includes(user.role)) return <>{children}</>;
  return (
    <div className="max-w-lg border-l-2 border-emerald py-4 pl-5">
      <Lock className="size-5 text-emerald" aria-hidden />
      <h1 className="mt-3 text-2xl font-semibold text-ink">Accès réservé</h1>
      <p className="mt-2 text-[15px] text-ink-muted">Cette section est réservée aux administrateurs AKIBA.</p>
      <ButtonLink href="/dashboard" variant="outline" className="mt-5">
        Retour au tableau de bord
      </ButtonLink>
    </div>
  );
}
