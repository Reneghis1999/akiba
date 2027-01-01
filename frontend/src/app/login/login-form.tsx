"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Field, Input, PasswordInput } from "@/components/ui/field";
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
    <form onSubmit={onSubmit} noValidate className="mt-7 flex flex-col gap-5">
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
        {(p) => <PasswordInput {...p} {...register("password")} autoComplete="current-password" className="h-12 text-[16px]" />}
      </Field>

      <Button type="submit" size="lg" className="mt-1" loading={isSubmitting || leaving}>
        {isSubmitting || leaving ? "Connexion en cours" : "Se connecter"}
      </Button>
    </form>
  );
}
