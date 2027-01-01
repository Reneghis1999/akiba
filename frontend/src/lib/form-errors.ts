import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { z } from "zod";

import { isApiError } from "./api-error";

/** The rules that can be checked while typing; the server also refuses common passwords and those close to the name. */
export const newPassword = z.string().min(10, "10 caractères au moins.").regex(/\D/, "Le mot de passe ne peut pas être composé uniquement de chiffres.");

/** Puts each server refusal under its field; anything else goes to the top of the form. */
export function applyServerErrors<T extends FieldValues>(error: unknown, fields: readonly string[], setError: UseFormSetError<T>) {
  if (!isApiError(error)) return setError("root", { message: "L'enregistrement a échoué. Réessayez." });
  let placed = false;
  for (const [field, messages] of Object.entries(error.fieldErrors)) {
    if (!fields.includes(field)) continue;
    setError(field as Path<T>, { message: messages[0] }, { shouldFocus: !placed });
    placed = true;
  }
  if (!placed) setError("root", { message: error.message });
}
