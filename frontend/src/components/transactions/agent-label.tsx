"use client";

import { shortRef } from "@/lib/format";
import { useSession } from "@/providers/session-provider";

/**
 * The transaction API only returns the performer's UUID (`performed_by`).
 * The current user is resolved from /auth/me/; other agents' names need a
 * users endpoint that the backend does not expose yet.
 */
export function AgentLabel({ id }: { id: string }) {
  const me = useSession();
  if (id === me.id) return <span className="text-ink">Vous</span>;
  return (
    <span className="font-mono text-[12px] text-ink-muted" title={`Agent ${id} — nom non exposé par l'API`}>
      AG·{shortRef(id)}
    </span>
  );
}
