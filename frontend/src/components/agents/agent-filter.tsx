"use client";

import { Select } from "@/components/ui/field";
import { useAgents } from "@/hooks/queries";

/** Agent filter for ADMIN lists, fed by `GET /users/` (first 100 accounts). */
export function AgentFilter({ value, onChange, className }: { value: string; onChange: (v: string | null) => void; className?: string }) {
  const agents = useAgents({ page_size: 100 });
  return (
    <Select aria-label="Filtrer par agent" value={value} onChange={(e) => onChange(e.target.value || null)} className={className} disabled={!agents.data}>
      <option value="">Tous les agents</option>
      {agents.data?.results.map((a) => (
        <option key={a.id} value={a.id}>
          {a.full_name}
          {a.is_active ? "" : " (désactivé)"}
        </option>
      ))}
    </Select>
  );
}
