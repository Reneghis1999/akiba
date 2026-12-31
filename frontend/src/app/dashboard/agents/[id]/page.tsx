import type { Metadata } from "next";

import { RoleGate } from "@/components/layout/role-gate";
import { AgentView } from "./agent-view";

export const metadata: Metadata = { title: "Fiche agent" };

export default async function AgentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RoleGate roles={["ADMIN"]}>
      <AgentView id={id} />
    </RoleGate>
  );
}
