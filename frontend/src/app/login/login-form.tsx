"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, Eye, EyeOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { InlineNotice } from "@/components/ui/states";
import { isApiError } from "@/lib/api-error";
import { login } from "@/lib/auth";

const schema = z.object({
  email: z.string().trim().min(1, "Saisissez votre email.").email("Adresse email invalide."),
  password: z.string().min(1, "Saisissez votre mot de passe."),
});
type Values = z.infer<typeof schema>;

function safeNext(next: string | null): string {
  return next && next.startsWith("/dashboard") && !next.startsWith("//") ? next : "/dashboard";
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<{ title: string; text: string } | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await login(values.email, values.password);
      router.replace(safeNext(params.get("next")));
      router.refresh();
    } catch (error) {
      if (isApiError(error)) {
        const titles: Record<string, string> = {
          unauthenticated: "Identifiants refusés",
          endpoint_unavailable: "Authentification indisponible",
          api_unreachable: "Backend injoignable",
          api_unconfigured: "API non configurée",
          network: "Hors ligne",
        };
        setServerError({ title: titles[error.code] ?? "Connexion impossible", text: error.message });
      } else {
        setServerError({ title: "Connexion impossible", text: "Une erreur inattendue est survenue." });
      }
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
      {params.get("expired") && !serverError && (
        <InlineNotice tone="warning">Votre session a expiré. Reconnectez-vous pour reprendre.</InlineNotice>
      )}
      {serverError && (
        <InlineNotice tone="danger" title={serverError.title}>
          {serverError.text}
        </InlineNotice>
      )}

      <Field label="Email professionnel" error={errors.email?.message} required>
        {(p) => <Input {...p} {...register("email")} type="email" autoComplete="username" inputMode="email" placeholder="prenom.nom@entreprise.com" />}
      </Field>

      <Field label="Mot de passe" error={errors.password?.message} required>
        {(p) => (
          <div className="relative">
            <Input {...p} {...register("password")} type={showPassword ? "text" : "password"} autoComplete="current-password" className="pr-11" />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-2 text-ink-muted hover:text-graphite"
              aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
              aria-pressed={showPassword}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        )}
      </Field>

      <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
        {isSubmitting ? "Connexion…" : "Se connecter"}
        {!isSubmitting && <ArrowRight className="size-4" aria-hidden />}
      </Button>

      <p className="text-[12.5px] leading-relaxed text-ink-muted">
        Les comptes sont créés par un administrateur AKIBA. En cas d&apos;oubli du mot de passe, contactez-le.
      </p>
    </form>
  );
}
