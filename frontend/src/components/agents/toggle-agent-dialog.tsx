"use client";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/overlay";
import { InlineNotice } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { useSetAgentActive } from "@/hooks/queries";
import type { Agent } from "@/types/api";

/** Confirmation before (de)activating an account. Refusals (self, last admin) come from the API. */
export function ToggleAgentDialog({ agent, open, onClose }: { agent: Agent; open: boolean; onClose: () => void }) {
  const { notify } = useToast();
  const change = useSetAgentActive();
  const off = agent.is_active;
  const close = () => {
    change.reset();
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      dismissible={!change.isPending}
      title={off ? `Désactiver ${agent.full_name} ?` : `Réactiver ${agent.full_name} ?`}
      description={off ? "Son accès à AKIBA est coupé immédiatement, y compris sur les écrans déjà ouverts. Son historique est conservé." : "La personne pourra de nouveau se connecter avec son email et son mot de passe."}
      footer={
        <>
          <Button variant="outline" onClick={close} disabled={change.isPending}>
            Annuler
          </Button>
          <Button
            variant={off ? "danger" : "primary"}
            loading={change.isPending}
            onClick={() =>
              change.mutate(
                { id: agent.id, active: !off },
                {
                  onSuccess: (a) => {
                    notify({ tone: "success", title: a.is_active ? "Compte réactivé" : "Compte désactivé", description: a.full_name });
                    close();
                  },
                },
              )
            }
          >
            {off ? "Désactiver le compte" : "Réactiver le compte"}
          </Button>
        </>
      }
    >
      {change.isError && <InlineNotice tone="danger">{change.error.message}</InlineNotice>}
    </Dialog>
  );
}
