"use client";

import { useForm, type FieldValues, type Path, type UseFormSetError } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Field, Input, PasswordInput, Select } from "@/components/ui/field";
import { InlineNotice } from "@/components/ui/states";
import { isApiError } from "@/lib/api-error";
import type { Agent, CreateAgentPayload, UpdateAgentPayload } from "@/types/api";

const identity = {
  first_name: z.string().trim().min(1, "Saisissez le prénom.").max(100, "100 caractères au plus."),
  last_name: z.string().trim().min(1, "Saisissez le nom.").max(100, "100 caractères au plus."),
  email: z.string().trim().min(1, "Saisissez l'email.").pipe(z.email("Cette adresse email est incomplète.")),
};
const password = z.string().min(10, "10 caractères au moins.").regex(/\D/, "Le mot de passe ne peut pas être composé uniquement de chiffres.");
const createSchema = z.object({
  ...identity,
  password,
  role: z.enum(["AGENT", "ADMIN"]),
});
const editSchema = z.object(identity);
const passwordSchema = z.object({ password });

type CreateValues = z.infer<typeof createSchema>;
type EditValues = z.infer<typeof editSchema>;

/** Puts each server refusal under its field; anything else goes to the top of the form. */
function applyServerErrors<T extends FieldValues>(error: unknown, fields: readonly string[], setError: UseFormSetError<T>) {
  if (!isApiError(error)) return setError("root", { message: "L'enregistrement a échoué. Réessayez." });
  let placed = false;
  for (const [field, messages] of Object.entries(error.fieldErrors)) {
    if (!fields.includes(field)) continue;
    setError(field as Path<T>, { message: messages[0] }, { shouldFocus: !placed });
    placed = true;
  }
  if (!placed) setError("root", { message: error.message });
}

function Footer({ onCancel, busy, disabled, children }: { onCancel: () => void; busy: boolean; disabled?: boolean; children: React.ReactNode }) {
  return (
    <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <Button variant="outline" onClick={onCancel} disabled={busy}>
        Annuler
      </Button>
      <Button type="submit" loading={busy} disabled={disabled}>
        {children}
      </Button>
    </div>
  );
}

export function CreateAgentForm({ onSubmit, onCancel }: { onSubmit: (v: CreateAgentPayload) => Promise<unknown>; onCancel: () => void }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateValues>({ resolver: zodResolver(createSchema), defaultValues: { first_name: "", last_name: "", email: "", password: "", role: "AGENT" } });

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(values);
    } catch (error) {
      applyServerErrors(error, Object.keys(createSchema.shape), setError);
    }
  });

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {errors.root && <InlineNotice tone="danger">{errors.root.message}</InlineNotice>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Prénom" error={errors.first_name?.message}>
          {(p) => <Input {...p} {...register("first_name")} data-autofocus autoComplete="off" />}
        </Field>
        <Field label="Nom" error={errors.last_name?.message}>
          {(p) => <Input {...p} {...register("last_name")} autoComplete="off" />}
        </Field>
      </div>
      <Field label="Email" error={errors.email?.message} hint="Il sert d'identifiant de connexion.">
        {(p) => <Input {...p} {...register("email")} type="email" inputMode="email" autoComplete="off" />}
      </Field>
      <Field label="Mot de passe" error={errors.password?.message} hint="10 caractères au moins, pas seulement des chiffres.">
        {(p) => <PasswordInput {...p} {...register("password")} autoComplete="new-password" />}
      </Field>
      <Field label="Rôle" error={errors.role?.message} hint="Un administrateur voit tous les clients et gère les comptes. Un agent ne voit que ses clients.">
        {(p) => (
          <Select {...p} {...register("role")}>
            <option value="AGENT">Agent</option>
            <option value="ADMIN">Administrateur</option>
          </Select>
        )}
      </Field>
      <Footer onCancel={onCancel} busy={isSubmitting}>
        Créer le compte
      </Footer>
    </form>
  );
}

export function EditAgentForm({ agent, onSubmit, onCancel }: { agent: Agent; onSubmit: (v: UpdateAgentPayload) => Promise<unknown>; onCancel: () => void }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<EditValues>({ resolver: zodResolver(editSchema), defaultValues: { first_name: agent.first_name, last_name: agent.last_name, email: agent.email } });

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(values);
    } catch (error) {
      applyServerErrors(error, Object.keys(editSchema.shape), setError);
    }
  });

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {errors.root && <InlineNotice tone="danger">{errors.root.message}</InlineNotice>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Prénom" error={errors.first_name?.message}>
          {(p) => <Input {...p} {...register("first_name")} data-autofocus autoComplete="off" />}
        </Field>
        <Field label="Nom" error={errors.last_name?.message}>
          {(p) => <Input {...p} {...register("last_name")} autoComplete="off" />}
        </Field>
      </div>
      <Field label="Email" error={errors.email?.message} hint="La personne se connectera avec cette nouvelle adresse.">
        {(p) => <Input {...p} {...register("email")} type="email" inputMode="email" autoComplete="off" />}
      </Field>
      <Footer onCancel={onCancel} busy={isSubmitting} disabled={!isDirty}>
        Enregistrer
      </Footer>
    </form>
  );
}

export function ResetPasswordForm({ onSubmit, onCancel }: { onSubmit: (password: string) => Promise<unknown>; onCancel: () => void }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof passwordSchema>>({ resolver: zodResolver(passwordSchema), defaultValues: { password: "" } });

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(values.password);
    } catch (error) {
      applyServerErrors(error, ["password"], setError);
    }
  });

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {errors.root && <InlineNotice tone="danger">{errors.root.message}</InlineNotice>}
      <Field label="Nouveau mot de passe" error={errors.password?.message} hint="10 caractères au moins, pas seulement des chiffres.">
        {(p) => <PasswordInput {...p} {...register("password")} data-autofocus autoComplete="new-password" />}
      </Field>
      <Footer onCancel={onCancel} busy={isSubmitting}>
        Remplacer le mot de passe
      </Footer>
    </form>
  );
}
