"use client";

import { useState } from "react";

import { AccessSheet } from "@/components/agents/access-sheet";
import { ResetPasswordForm } from "@/components/agents/agent-form";
import { Dialog } from "@/components/ui/overlay";
import { useResetAgentPassword } from "@/hooks/queries";
import type { Agent } from "@/types/api";

/** For someone who forgot their password: the administrator chooses a new one and hands it over. */
export function ResetPasswordDialog({ agent, open, onClose }: { agent: Agent; open: boolean; onClose: () => void }) {
  const reset = useResetAgentPassword(agent.id);
  const [password, setPassword] = useState<string | null>(null);
  const close = () => {
    setPassword(null);
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={password ? "Mot de passe remplacé" : `Nouveau mot de passe pour ${agent.full_name}`}
      description={password ? undefined : "L'ancien cesse de fonctionner. La personne devra se reconnecter avec le nouveau."}
    >
      {password ? (
        <AccessSheet agent={agent} password={password} onDone={close} />
      ) : (
        <ResetPasswordForm
          onCancel={close}
          onSubmit={async (value) => {
            await reset.mutateAsync(value);
            setPassword(value);
          }}
        />
      )}
    </Dialog>
  );
}
