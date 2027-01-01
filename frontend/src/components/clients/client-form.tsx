"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { InlineNotice } from "@/components/ui/states";
import { isApiError } from "@/lib/api-error";
import { dayKey } from "@/lib/format";
import type { Client, CreateClientPayload, UpdateClientPayload } from "@/types/api";

const today = () => dayKey(new Date());

const schema = z.object({
  first_name: z.string().trim().min(1, "Le prénom est obligatoire.").max(100, "100 caractères au plus."),
  last_name: z.string().trim().min(1, "Le nom est obligatoire.").max(100, "100 caractères au plus."),
  gender: z.enum(["MALE", "FEMALE"], { message: "Choisissez le genre." }),
  birth_date: z
    .string()
    .min(1, "La date de naissance est obligatoire.")
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide.")
    .refine((v) => v < today(), "La date de naissance doit être passée.")
    .refine((v) => v >= "1900-01-01", "Date invalide."),
  phone_number: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s.()-]/g, ""))
    .pipe(z.string().regex(/^\+?\d{8,15}$/, "8 à 15 chiffres, avec ou sans indicatif.")),
  email: z
    .string()
    .trim()
    .max(254)
    .refine((v) => v === "" || z.email().safeParse(v).success, "Adresse email invalide."),
  address: z.string().trim().min(1, "L'adresse est obligatoire.").max(255, "255 caractères au plus."),
  identity_document_type: z.enum(["NATIONAL_ID", "PASSPORT"], { message: "Choisissez le type de pièce." }),
  identity_document_number: z.string().trim().min(3, "Numéro de pièce trop court.").max(50, "50 caractères au plus."),
  is_active: z.boolean(),
});

type FormInput = z.input<typeof schema>;
type FormOutput = z.output<typeof schema>;

const FIELDS = Object.keys(schema.shape) as (keyof FormInput)[];

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-x-10 gap-y-4 border-t border-line-strong py-6 first:border-t-2 first:border-ink lg:grid-cols-[240px_minmax(0,1fr)]">
      <legend className="sr-only">{title}</legend>
      <div>
        <h2 className="text-[16px] font-semibold">{title}</h2>
        <p className="mt-1 text-[13px] text-ink-soft">{description}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export function ClientForm({
  mode,
  client,
  onSubmit,
  onCancel,
}: {
  mode: "create" | "edit";
  client?: Client;
  onSubmit: (payload: CreateClientPayload | UpdateClientPayload) => Promise<unknown>;
  onCancel: () => void;
}) {
  const editing = mode === "edit";
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(schema),
    defaultValues: client
      ? {
          first_name: client.first_name,
          last_name: client.last_name,
          gender: client.gender,
          birth_date: client.birth_date,
          phone_number: client.phone_number,
          email: client.email ?? "",
          address: client.address,
          identity_document_type: client.identity_document_type,
          identity_document_number: client.identity_document_number,
          is_active: client.is_active,
        }
      : {
          first_name: "",
          last_name: "",
          // Empty on purpose: this choice is final, it must never be made by default.
          gender: "" as never,
          birth_date: "",
          phone_number: "",
          email: "",
          address: "",
          identity_document_type: "" as never,
          identity_document_number: "",
          is_active: true,
        },
  });

  const submit = handleSubmit(async (v) => {
    const common = {
      first_name: v.first_name,
      last_name: v.last_name,
      phone_number: v.phone_number,
      email: v.email === "" ? null : v.email,
      address: v.address,
    };
    const payload: CreateClientPayload | UpdateClientPayload = editing
      ? { ...common, is_active: v.is_active } // identity fields are immutable server-side: never sent
      : {
          ...common,
          gender: v.gender,
          birth_date: v.birth_date,
          identity_document_type: v.identity_document_type,
          identity_document_number: v.identity_document_number,
        };
    try {
      await onSubmit(payload);
    } catch (error) {
      if (isApiError(error)) {
        let mapped = false;
        for (const [field, messages] of Object.entries(error.fieldErrors)) {
          if ((FIELDS as string[]).includes(field)) {
            setError(field as keyof FormInput, { type: "server", message: messages[0] });
            mapped = true;
          }
        }
        setError("root.server", { type: "server", message: mapped ? "Corrigez les champs signalés, puis enregistrez de nouveau." : error.message });
      } else {
        setError("root.server", { type: "server", message: "L'enregistrement a échoué. Réessayez." });
      }
    }
  });

  return (
    <form onSubmit={submit} noValidate className="max-w-[1040px]">
      {errors.root?.server && (
        <div role="alert" className="mb-4">
          <InlineNotice tone="danger">{errors.root.server.message}</InlineNotice>
        </div>
      )}

      <div className="border-b border-line-strong">
        <Section title="Identité" description={editing ? "Le genre et la date de naissance sont figés depuis l'inscription." : "Comme sur la pièce d'identité. Le genre et la date de naissance ne seront plus modifiables."}>
          <Field label="Prénom" error={errors.first_name?.message}>
            {(p) => <Input {...p} {...register("first_name")} autoComplete="off" autoFocus={!editing} />}
          </Field>
          <Field label="Nom" error={errors.last_name?.message}>
            {(p) => <Input {...p} {...register("last_name")} autoComplete="off" />}
          </Field>
          <Field label="Genre" error={errors.gender?.message} locked={editing}>
            {(p) => (
              <Select {...p} {...register("gender")} disabled={editing}>
                <option value="" disabled>
                  Choisir
                </option>
                <option value="FEMALE">Femme</option>
                <option value="MALE">Homme</option>
              </Select>
            )}
          </Field>
          <Field label="Date de naissance" error={errors.birth_date?.message} locked={editing}>
            {(p) => <Input {...p} {...register("birth_date")} type="date" min="1900-01-01" max={today()} disabled={editing} />}
          </Field>
        </Section>

        <Section title="Pièce d'identité" description={editing ? "Figée depuis l'inscription." : "Une pièce ne peut servir qu'à un seul client. Elle ne sera plus modifiable."}>
          <Field label="Type de pièce" error={errors.identity_document_type?.message} locked={editing}>
            {(p) => (
              <Select {...p} {...register("identity_document_type")} disabled={editing}>
                <option value="" disabled>
                  Choisir
                </option>
                <option value="NATIONAL_ID">Carte nationale d&apos;identité</option>
                <option value="PASSPORT">Passeport</option>
              </Select>
            )}
          </Field>
          <Field label="Numéro de pièce" error={errors.identity_document_number?.message} locked={editing}>
            {(p) => <Input {...p} {...register("identity_document_number")} disabled={editing} autoComplete="off" className="font-mono" />}
          </Field>
        </Section>

        <Section title="Coordonnées" description="Le téléphone est unique : c'est lui qui retrouve le client au guichet.">
          <Field label="Téléphone" error={errors.phone_number?.message} hint={"Avec ou sans indicatif, par exemple +228\u00a090\u00a012\u00a034\u00a056"}>
            {(p) => <Input {...p} {...register("phone_number")} type="tel" inputMode="tel" autoComplete="off" className="tabular" />}
          </Field>
          <Field label="Email" optional error={errors.email?.message}>
            {(p) => <Input {...p} {...register("email")} type="email" inputMode="email" autoComplete="off" />}
          </Field>
          <Field label="Adresse" error={errors.address?.message} className="sm:col-span-2">
            {(p) => <Input {...p} {...register("address")} autoComplete="off" />}
          </Field>
        </Section>

        {editing && (
          <Section title="Statut" description="L'historique est conservé dans tous les cas.">
            <label className="flex cursor-pointer items-start gap-3 sm:col-span-2">
              <input type="checkbox" {...register("is_active")} className="mt-0.5 size-5 accent-[var(--royal)]" />
              <span>
                <span className="block font-medium">Client actif</span>
                <span className="block text-[13px] text-ink-soft">Un client désactivé ne peut plus faire ni recevoir aucune opération.</span>
              </span>
            </label>
          </Section>
        )}
      </div>

      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
        <Button variant="outline" size="lg" onClick={onCancel} disabled={isSubmitting}>
          Annuler
        </Button>
        <Button type="submit" size="lg" loading={isSubmitting} disabled={editing && !isDirty}>
          {editing ? "Enregistrer les modifications" : "Créer le client"}
        </Button>
        {!editing && <p className="text-[13px] text-ink-soft sm:ml-3">Son wallet s&apos;ouvre en même temps, à 0 FCFA.</p>}
      </div>
    </form>
  );
}
