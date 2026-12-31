"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { InlineNotice } from "@/components/ui/states";
import { isApiError } from "@/lib/api-error";
import { login } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";

const schema = z.object({
  email: z.string().trim().min(1, "Saisissez votre email.").pipe(z.email("Cette adresse email est incomplète.")),
  password: z.string().min(1, "Saisissez votre mot de passe."),
});
type Values = z.infer<typeof schema>;

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [visible, setVisible] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  const {
    register,
    handleSubmit,
    setFocus,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });

  const onSubmit = handleSubmit(async (values) => {
    setRefusal(null);
    try {
      await login(values.email, values.password);
      setLeaving(true);
      router.replace(safeNext(params.get("next")));
      router.refresh();
    } catch (error) {
      setRefusal(isApiError(error) ? error.message : "La connexion a échoué. Réessayez.");
      if (isApiError(error) && error.code === "validation") {
        resetField("password");
        setFocus("password");
      }
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="mt-8 flex flex-col gap-5">
      {params.get("expired") && !refusal && <InlineNotice tone="warning">Votre session a expiré. Reconnectez-vous pour reprendre où vous en étiez.</InlineNotice>}
      {refusal && (
        <div role="alert">
          <InlineNotice tone="danger">{refusal}</InlineNotice>
        </div>
      )}

      <Field label="Email" error={errors.email?.message}>
        {(p) => <Input {...p} {...register("email")} type="email" autoComplete="username" inputMode="email" autoCapitalize="none" autoFocus className="h-12 text-[16px]" />}
      </Field>

      <Field label="Mot de passe" error={errors.password?.message}>
        {(p) => (
          <div className="relative">
            <Input {...p} {...register("password")} type={visible ? "text" : "password"} autoComplete="current-password" className="h-12 pr-12 text-[16px]" />
            <button
              type="button"
              onClick={() => setVisible((v) => !v)}
              aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
              aria-pressed={visible}
              className="absolute top-1/2 right-1 grid size-10 -translate-y-1/2 place-items-center rounded-control text-ink-soft hover:text-ink"
            >
              {visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </button>
          </div>
        )}
      </Field>

      <Button type="submit" size="lg" loading={isSubmitting || leaving}>
        {isSubmitting || leaving ? "Connexion en cours" : "Se connecter"}
      </Button>

      <p className="text-[13px] text-ink-soft">Mot de passe oublié ou compte bloqué ? Seul un administrateur peut rétablir votre accès.</p>
    </form>
  );
}
