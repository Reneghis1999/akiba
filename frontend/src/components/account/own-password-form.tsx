"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Field, PasswordInput } from "@/components/ui/field";
import { InlineNotice } from "@/components/ui/states";
import { applyServerErrors, newPassword } from "@/lib/form-errors";
import { changeOwnPassword } from "@/lib/users";

const fields = { password: newPassword, again: z.string() };
const same = (v: { password: string; again: string }) => v.password === v.again;
const different = { path: ["again"], message: "Les deux mots de passe sont différents." };
const firstSchema = z.object({ current_password: z.string(), ...fields }).refine(same, different);
const changeSchema = z.object({ current_password: z.string().min(1, "Saisissez votre mot de passe actuel."), ...fields }).refine(same, different);
type Values = z.infer<typeof changeSchema>;

/** `first`: the password in use was handed over by someone else and has just been typed, so it is not asked again. */
export function OwnPasswordForm({ first = false, email, submitLabel, onDone }: { first?: boolean; email: string; submitLabel: string; onDone: () => void | Promise<unknown> }) {
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(first ? firstSchema : changeSchema), defaultValues: { current_password: "", password: "", again: "" } });

  const submit = handleSubmit(async ({ current_password, password }) => {
    try {
      await changeOwnPassword(first ? { password } : { current_password, password });
      reset();
      await onDone();
    } catch (error) {
      applyServerErrors(error, ["current_password", "password"], setError);
    }
  });

  return (
    <form method="post" onSubmit={submit} noValidate className="flex flex-col gap-5">
      {errors.root && (
        <div role="alert">
          <InlineNotice tone="danger">{errors.root.message}</InlineNotice>
        </div>
      )}
      {/* Tells password managers which account the new password belongs to. */}
      <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
      {!first && (
        <Field label="Mot de passe actuel" error={errors.current_password?.message}>
          {(p) => <PasswordInput {...p} {...register("current_password")} autoComplete="current-password" />}
        </Field>
      )}
      <Field label="Nouveau mot de passe" error={errors.password?.message} hint="10 caractères au moins, pas seulement des chiffres, sans votre nom.">
        {(p) => <PasswordInput {...p} {...register("password")} autoComplete="new-password" autoFocus={first} />}
      </Field>
      <Field label="Le même, une seconde fois" error={errors.again?.message}>
        {(p) => <PasswordInput {...p} {...register("again")} autoComplete="new-password" />}
      </Field>
      <Button type="submit" size={first ? "lg" : "md"} loading={isSubmitting} className={first ? "mt-1" : "self-start max-sm:w-full"}>
        {submitLabel}
      </Button>
    </form>
  );
}
