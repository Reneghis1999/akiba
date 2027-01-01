import type { Metadata } from "next";

import { Entrance } from "@/components/layout/entrance";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Connexion" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { next, expired, idle } = await searchParams;
  return (
    <Entrance title="Connexion" description="Accès réservé au personnel d'AKIBA.">
      <LoginForm next={typeof next === "string" ? next : null} ended={idle ? "idle" : expired ? "expired" : null} />
      <p className="mt-6">
        <strong className="font-medium">Première connexion ou mot de passe oublié&nbsp;?</strong>{" "}
        <span className="text-ink-soft">Un administrateur vous remet un mot de passe provisoire, que vous remplacez en entrant.</span>
      </p>
    </Entrance>
  );
}
