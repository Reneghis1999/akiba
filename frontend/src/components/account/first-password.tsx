"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { Entrance } from "@/components/layout/entrance";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { qk } from "@/hooks/queries";
import type { CurrentUser } from "@/types/api";
import { OwnPasswordForm } from "./own-password-form";

/** Takes the place of the workspace while the password in use was chosen by someone else. */
export function FirstPassword({ user, onLogout }: { user: CurrentUser; onLogout: () => void }) {
  const qc = useQueryClient();
  const { notify } = useToast();
  const [leaving, setLeaving] = useState(false);
  return (
    <Entrance
      title="Choisissez votre mot de passe"
      description={`Bonjour ${user.first_name}. Celui qu'on vous a remis ne sert qu'une fois\u00a0: personne d'autre ne doit connaître le prochain.`}
    >
      <div className="mt-8" data-leaving={leaving || undefined}>
        <OwnPasswordForm
          first
          email={user.email}
          submitLabel="Enregistrer et entrer"
          onDone={async () => {
            setLeaving(true);
            // The cover finishes folding before the workspace takes its place.
            await new Promise((done) => setTimeout(done, 300));
            await qc.invalidateQueries({ queryKey: qk.me });
            notify({ tone: "success", title: "Mot de passe enregistré" });
          }}
        />
        <Button variant="ghost" className="mt-2 w-full" onClick={onLogout}>
          Se déconnecter
        </Button>
      </div>
    </Entrance>
  );
}
