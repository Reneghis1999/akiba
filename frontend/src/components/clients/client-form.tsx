"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { InlineNotice } from "@/components/ui/states";
import { isApiError } from "@/lib/api-error";
import type { Client, CreateClientPayload, UpdateClientPayload } from "@/types/api";

const today = () => new Date().toISOString().slice(0, 10);

const schema = z.object({
  first_name: z.string().trim().min(1, "Le prénom est obligatoire.").max(100, "100 caractères maximum."),
  last_name: z.string().trim().min(1, "Le nom est obligatoire.").max(100, "100 caractères maximum."),
  gender: z.enum(["MALE", "FEMALE"], { message: "Sélectionnez le sexe." }),
  birth_date: z
    .string()
    .min(1, "La date de naissance est obligatoire.")
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide.")
    .refine((v) => v <= today(), "La date ne peut pas être dans le futur.")
    .refine((v) => v >= "1900-01-01", "Date invalide."),
  phone_number: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s.-]/g, ""))
    .pipe(z.string().regex(/^\+?\d{8,15}$/, "Numéro invalide (8 à 15 chiffres, indicatif + accepté).")),
  email: z
    .string()
    .trim()
    .max(254)
    .refine((v) => v === "" || z.email().safeParse(v).success, "Adresse email invalide."),
  address: z.string().trim().min(1, "L'adresse est obligatoire.").max(500, "500 caractères maximum."),
  identity_document_type: z.enum(["NATIONAL_ID", "PASSPORT"], { message: "Sélectionnez le type de pièce." }),
  identity_document_number: z.string().trim().min(3, "Numéro de pièce trop court.").max(100, "100 caractères maximum."),
  is_active: z.boolean(),
});

type FormInput = z.input<typeof schema>;
type FormOutput = z.output<typeof schema>;

const FIELDS = Object.keys(schema.shape) as (keyof FormInput)[];

function Section({ index, title, description, children }: { index: string; title: string; description: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-6 border-t border-line py-8 first:border-t-0 first:pt-0 lg:grid-cols-12">
      <legend className="sr-only">{title}</legend>
      <div className="lg:col-span-4">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-signal">{index}</p>
        <h2 className="mt-2 text-lg font-semibold text-ink">{title}</h2>
        <p className="mt-1 text-[13.5px] leading-relaxed text-ink-muted">{description}</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:col-span-8">{children}</div>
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
          gender: undefined,
          birth_date: "",
          phone_number: "",
          email: "",
          address: "",
          identity_document_type: undefined,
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
        setError("root.server", { type: "server", message: mapped ? "Le serveur a refusé certaines informations." : error.message });
      } else {
        setError("root.server", { type: "server", message: "Une erreur inattendue est survenue." });
      }
    }
  });

  const lockedHint = "Non modifiable après création (règle du backend).";

  return (
    <form onSubmit={submit} noValidate>
      {errors.root?.server && (
        <InlineNotice tone="danger" className="mb-6">
          {errors.root.server.message}
        </InlineNotice>
      )}

      <Section index="A" title="Informations personnelles" description="Identité civile du titulaire du portefeuille.">
        <Field label="Prénom" error={errors.first_name?.message} required>
          {(p) => <Input {...p} {...register("first_name")} autoComplete="off" />}
        </Field>
        <Field label="Nom" error={errors.last_name?.message} required>
          {(p) => <Input {...p} {...register("last_name")} autoComplete="off" />}
        </Field>
        <Field label="Sexe" error={errors.gender?.message} required={!editing} locked={editing} hint={editing ? lockedHint : undefined}>
          {(p) => (
            <Select {...p} {...register("gender")} disabled={editing}>
              <option value="" disabled>Sélectionner…</option>
              <option value="FEMALE">Femme</option>
              <option value="MALE">Homme</option>
            </Select>
          )}
        </Field>
        <Field label="Date de naissance" error={errors.birth_date?.message} required={!editing} locked={editing} hint={editing ? lockedHint : undefined}>
          {(p) => <Input {...p} {...register("birth_date")} type="date" max={today()} disabled={editing} />}
        </Field>
      </Section>

      <Section index="B" title="Coordonnées" description="Le téléphone est unique : il sert à retrouver le client au guichet.">
        <Field label="Téléphone" error={errors.phone_number?.message} required hint="Ex. +22890123456">
          {(p) => <Input {...p} {...register("phone_number")} type="tel" inputMode="tel" autoComplete="off" className="tabular" />}
        </Field>
        <Field label="Email" error={errors.email?.message} hint="Facultatif — unique s'il est renseigné.">
          {(p) => <Input {...p} {...register("email")} type="email" inputMode="email" autoComplete="off" />}
        </Field>
        <Field label="Adresse" error={errors.address?.message} required className="sm:col-span-2">
          {(p) => <Textarea {...p} {...register("address")} rows={3} />}
        </Field>
      </Section>

      <Section index="C" title="Identification" description="Pièce d'identité présentée lors de l'ouverture. Verrouillée après création.">
        <Field label="Type de pièce" error={errors.identity_document_type?.message} required={!editing} locked={editing}>
          {(p) => (
            <Select {...p} {...register("identity_document_type")} disabled={editing}>
              <option value="" disabled>Sélectionner…</option>
              <option value="NATIONAL_ID">Carte nationale d&apos;identité</option>
              <option value="PASSPORT">Passeport</option>
            </Select>
          )}
        </Field>
        <Field label="Numéro de pièce" error={errors.identity_document_number?.message} required={!editing} locked={editing}>
          {(p) => <Input {...p} {...register("identity_document_number")} disabled={editing} autoComplete="off" className="font-mono" />}
        </Field>
      </Section>

      {editing && (
        <Section index="D" title="Statut" description="Un client inactif reste consultable ; son historique est conservé.">
          <label className="flex cursor-pointer items-start gap-3 rounded-[var(--radius-sm)] border border-line bg-warm-white p-4 sm:col-span-2">
            <input type="checkbox" {...register("is_active")} className="mt-0.5 size-4 accent-[var(--prune)]" />
            <span>
              <span className="block text-sm font-medium text-ink">Client actif</span>
              <span className="block text-[13px] text-ink-muted">Décochez pour désactiver le client.</span>
            </span>
          </label>
        </Section>
      )}

      {!editing && (
        <InlineNotice tone="info" className="mb-2">
          À l&apos;enregistrement, le backend crée automatiquement le portefeuille du client avec un solde de 0 FCFA.
        </InlineNotice>
      )}

      <div className="sticky bottom-0 -mx-4 mt-6 flex flex-col-reverse gap-2 border-t border-line bg-sand-light/95 px-4 py-4 sm:mx-0 sm:flex-row sm:justify-end sm:bg-transparent sm:px-0">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Annuler
        </Button>
        <Button type="submit" variant={editing ? "prune" : "primary"} loading={isSubmitting} disabled={editing && !isDirty}>
          {editing ? "Enregistrer les modifications" : "Créer le client et son wallet"}
        </Button>
      </div>
    </form>
  );
}
