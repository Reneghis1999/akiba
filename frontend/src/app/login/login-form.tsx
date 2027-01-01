"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Field, Input, PasswordInput } from "@/components/ui/field";
import { InlineNotice } from "@/components/ui/states";
import { isApiError } from "@/lib/api-error";
import { login } from "@/lib/auth";
import { IDLE_MINUTES, markAction } from "@/lib/idle";
import { safeNext } from "@/lib/safe-next";

const schema = z.object({
  email: z.string().trim().min(1, "Saisissez votre email.").pipe(z.email("Cette adresse email est incomplète.")),
  password: z.string().min(1, "Saisissez votre mot de passe."),
});
type Values = z.infer<typeof schema>;

const ENDED = {
  idle: `Vous avez été déconnecté après ${IDLE_MINUTES} minutes sans activité. Reconnectez-vous pour reprendre où vous en étiez.`,
  expired: "Votre session a expiré. Reconnectez-vous pour reprendre où vous en étiez.",
};

export function LoginForm({ next, ended }: { next: string | null; ended: keyof typeof ENDED | null }) {
  const router = useRouter();
  const [refusal, setRefusal] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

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
      const { user } = await login(values.email, values.password);
      markAction();
      // The cover stays closed for someone who still has to choose their password.
      setLeaving(!user?.must_change_password);
      router.replace(safeNext(next));
      router.refresh();
    } catch (error) {
      setRefusal(isApiError(error) ? error.message : "La connexion a échoué. Réessayez.");
      if (isApiError(error) && error.code === "validation") {
        resetField("password");
        setFocus("password");
      }
    }
  });

  const watchCapsLock = (event: React.KeyboardEvent) => setCapsLock(event.getModifierState("CapsLock"));

  return (
    // `method="post"`: sent before the page is ready, the password would otherwise end up in the address bar.
    <form method="post" onSubmit={onSubmit} noValidate data-leaving={leaving || undefined} className="mt-8 flex flex-col gap-5">
      {ended && !refusal && <InlineNotice tone="warning">{ENDED[ended]}</InlineNotice>}
      {refusal && (
        <div role="alert">
          <InlineNotice tone="danger">{refusal}</InlineNotice>
        </div>
      )}

      <Field label="Email" error={errors.email?.message}>
        {(p) => <Input {...p} {...register("email")} type="email" autoComplete="username" inputMode="email" autoCapitalize="none" spellCheck={false} autoFocus className="h-12 text-[16px] max-lg:h-12" />}
      </Field>

      <Field label="Mot de passe" error={errors.password?.message} hint={capsLock ? "Le verrouillage des majuscules est activé." : undefined}>
        {(p) => (
          <PasswordInput
            {...p}
            {...register("password")}
            autoComplete="current-password"
            onKeyDown={watchCapsLock}
            onKeyUp={watchCapsLock}
            className="h-12 text-[16px] max-lg:h-12"
          />
        )}
      </Field>

      <Button type="submit" size="lg" className="mt-1" loading={isSubmitting || leaving}>
        {leaving ? "Ouverture de votre espace" : isSubmitting ? "Vérification" : "Se connecter"}
      </Button>
    </form>
  );
}
