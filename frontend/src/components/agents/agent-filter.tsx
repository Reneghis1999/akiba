"use client";

import { Select } from "@/components/ui/field";
import { useAgents } from "@/hooks/queries";

/** Agent picker for ADMIN filters, fed by `GET /users/` (first 100 accounts). */
export function AgentFilter({ id, value, onChange }: { id: string; value: string; onChange: (v: string | null) => void }) {
  const agents = useAgents({ page_size: 100 });
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="text-[13px] text-ink-muted">Agent</label>
      <Select id={id} value={value} onChange={(e) => onChange(e.target.value || null)} className="h-9 w-48" disabled={!agents.data}>
        <option value="">Tous les agents</option>
        {agents.data?.results.map((a) => (
          <option key={a.id} value={a.id}>
            {a.full_name}{a.is_active ? "" : " (inactif)"}
          </option>
        ))}
      </Select>
    </div>
  );
}
