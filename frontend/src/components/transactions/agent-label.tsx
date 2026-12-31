"use client";

import Link from "next/link";

import { useSession } from "@/providers/session-provider";
import type { UserSummary } from "@/types/api";

/** Operator name; "Vous" for the signed-in user. An ADMIN gets a link to the agent's page. */
export function AgentLabel({ agent, link = true }: { agent: UserSummary; link?: boolean }) {
  const me = useSession();
  if (agent.id === me.id) return <span>Vous</span>;
  if (link && me.role === "ADMIN") {
    return (
      <Link href={`/dashboard/agents/${agent.id}`} className="underline-offset-4 hover:underline">
        {agent.full_name}
      </Link>
    );
  }
  return <span>{agent.full_name}</span>;
}
