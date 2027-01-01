"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DataList } from "@/components/ui/data-list";
import type { Agent } from "@/types/api";

/** What the administrator hands over so that the person can sign in. The password is shown here once. */
export function AccessSheet({ agent, password, onDone }: { agent: Agent; password: string; onDone: () => void }) {
  const [copied, setCopied] = useState<"no" | "yes" | "failed">("no");
  const text = useRef<HTMLDivElement>(null);
  // The form that had the focus is gone. Not on "Terminé": a reflex Enter would close the only view of the password.
  useEffect(() => text.current?.focus(), []);
  const address = `${window.location.origin}/login`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`AKIBA\nAdresse : ${address}\nEmail : ${agent.email}\nMot de passe provisoire : ${password}`);
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
  };

  return (
    <div ref={text} tabIndex={-1} className="outline-none">
      <p>
        Remettez ces accès à {agent.full_name}, qui choisira son propre mot de passe à la connexion. Celui-ci ne sera plus affiché après la fermeture de cette fenêtre.
      </p>
      <DataList
        className="mt-4 border-t-2 border-ink"
        items={[
          { label: "Adresse", value: address },
          { label: "Email", value: agent.email },
          { label: "Mot de passe provisoire", value: password, mono: true },
        ]}
      />
      <p role="status" className="min-h-5 text-[13px] text-ink-soft">
        {copied === "yes" ? "Accès copiés." : copied === "failed" ? "La copie est bloquée par le navigateur : recopiez les lignes ci-dessus." : ""}
      </p>
      <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={copy}>
          {copied === "yes" ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />} Copier les accès
        </Button>
        <Button onClick={onDone}>
          Terminé
        </Button>
      </div>
    </div>
  );
}
