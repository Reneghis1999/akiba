"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { InlineNotice } from "@/components/ui/states";
import { isApiError } from "@/lib/api-error";
import type { CreateAgentPayload } from "@/types/api";

const schema = z.object({
  first_name: z.string().trim().min(1, "Prénom obligatoire.").max(100),
  last_name: z.string().trim().min(1, "Nom obligatoire.").max(100),
  email: z.string().trim().email("Adresse email invalide."),
  password: z.string().min(10, "10 caractères minimum.").regex(/\D/, "Le mot de passe ne peut pas être uniquement numérique."),
  role: z.enum(["AGENT", "ADMIN"]),
});
type Values = z.infer<typeof schema>;

export function AgentForm({ onSubmit, onCancel }: { onSubmit: (v: CreateAgentPayload) => Promise<unknown>; onCancel: () => void }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { first_name: "", last_name: "", email: "", password: "", role: "AGENT" } });

  const submit = handleSubmit(async (v) => {
    try {
      await onSubmit(v);
    } catch (error) {
      if (isApiError(error)) {
        for (const [field, messages] of Object.entries(error.fieldErrors)) {
          if (field in schema.shape) setError(field as keyof Values, { message: messages[0] });
        }
        setError("root", { message: error.message });
      }
    }
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-4 p-5">
      {errors.root && <InlineNotice tone="danger">{errors.root.message}</InlineNotice>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Prénom" error={errors.first_name?.message} required>{(p) => <Input {...p} {...register("first_name")} />}</Field>
        <Field label="Nom" error={errors.last_name?.message} required>{(p) => <Input {...p} {...register("last_name")} />}</Field>
      </div>
      <Field label="Email" error={errors.email?.message} required>{(p) => <Input {...p} {...register("email")} type="email" autoComplete="off" />}</Field>
      <Field label="Mot de passe initial" error={errors.password?.message} required hint="Transmis une seule fois au serveur, jamais conservé dans le navigateur.">
        {(p) => <Input {...p} {...register("password")} type="password" autoComplete="new-password" />}
      </Field>
      <Field label="Rôle" error={errors.role?.message} required>
        {(p) => (
          <Select {...p} {...register("role")}>
            <option value="AGENT">Agent</option>
            <option value="ADMIN">Administrateur</option>
          </Select>
        )}
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>Annuler</Button>
        <Button type="submit" variant="graphite" loading={isSubmitting}>Créer le compte</Button>
      </div>
    </form>
  );
}
