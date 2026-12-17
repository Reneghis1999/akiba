"use client";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/overlay";
import { useToast } from "@/components/ui/toast";
import { useSetAgentActive } from "@/hooks/queries";
import type { Agent } from "@/types/api";

/** Confirmation before (de)activating an account. Business refusals (self, last admin) come from the API. */
export function ToggleAgentDialog({ agent, onClose }: { agent: Agent | null; onClose: () => void }) {
  const { notify } = useToast();
  const mutation = useSetAgentActive();
  if (!agent) return null;
  const deactivating = agent.is_active;
  return (
    <Dialog
      open
      onClose={onClose}
      title={deactivating ? `Désactiver ${agent.full_name} ?` : `Réactiver ${agent.full_name} ?`}
      description={
        deactivating
          ? "Le compte ne pourra plus se connecter et ses sessions ouvertes sont révoquées. Son historique d'opérations est conservé."
          : "Le compte pourra de nouveau se connecter à AKIBA."
      }
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={mutation.isPending}>Annuler</Button>
          <Button
            variant={deactivating ? "danger" : "primary"}
            loading={mutation.isPending}
            onClick={() =>
              mutation.mutate(
                { id: agent.id, active: !agent.is_active },
                {
                  onSuccess: (a) => {
                    notify({ tone: "success", title: a.is_active ? "Compte réactivé" : "Compte désactivé", description: a.full_name });
                    onClose();
                  },
                  onError: (e) => notify({ tone: "error", title: "Action refusée", description: e instanceof Error ? e.message : undefined }),
                },
              )
            }
          >
            {deactivating ? "Désactiver le compte" : "Réactiver le compte"}
          </Button>
        </>
      }
    />
  );
}
