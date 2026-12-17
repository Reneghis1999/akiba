"use client";

import Link from "next/link";

import { useSession } from "@/providers/session-provider";
import type { UserSummary } from "@/types/api";

/** Operator name as returned by the API; "Vous" for the signed-in user. ADMIN gets a link to the agent file. */
export function AgentLabel({ agent, link = true }: { agent: UserSummary; link?: boolean }) {
  const me = useSession();
  if (agent.id === me.id) return <span className="font-medium text-ink">Vous</span>;
  if (link && me.role === "ADMIN") {
    return (
      <Link href={`/dashboard/agents/${agent.id}`} className="relative z-10 text-ink hover:text-emerald-deep hover:underline">
        {agent.full_name}
      </Link>
    );
  }
  return <span className="text-ink">{agent.full_name}</span>;
}
