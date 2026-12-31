/**
 * Error model shared by the BFF route handlers and the browser client.
 * Understands DRF error payloads:
 *   { "detail": "..." }
 *   { "field": ["msg", ...], "non_field_errors": ["..."] }
 *   { "field": "msg" }   (ClientSerializer.validate raises this shape)
 */

export type ApiErrorCode =
  | "network" // browser could not reach the Next.js server
  | "api_unconfigured" // AKIBA_API_URL missing in production
  | "api_unreachable" // Django did not answer
  | "endpoint_unavailable" // route does not exist on the Django side (404 non-JSON)
  | "session_expired"
  | "access_expired" // short-lived access token gone; the client refreshes once and retries
  | "unauthenticated"
  | "forbidden"
  | "not_found"
  | "validation"
  | "conflict"
  | "rate_limited"
  | "timeout"
  | "server"
  | "unknown";

export type FieldErrors = Record<string, string[]>;

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly fieldErrors: FieldErrors;
  /** Stable business code sent by Django, e.g. "insufficient_funds", "client_inactive". */
  readonly reason: string | null;

  constructor(opts: { status: number; code: ApiErrorCode; message: string; fieldErrors?: FieldErrors; reason?: string | null }) {
    super(opts.message);
    this.name = "ApiError";
    this.status = opts.status;
    this.code = opts.code;
    this.fieldErrors = opts.fieldErrors ?? {};
    this.reason = opts.reason ?? null;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

function toStringList(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(toStringList);
  if (value && typeof value === "object") return Object.values(value).flatMap(toStringList);
  return [];
}

/** Translations for the stock English messages Django and DRF can still send. */
const MESSAGE_FR: Record<string, string> = {
  "Insufficient balance.": "Solde insuffisant pour ce retrait.",
  "Amount must be greater than zero.": "Le montant doit être supérieur à zéro.",
  "Invalid transaction type.": "Type d'opération invalide.",
  "You cannot access this client.": "Vous n'avez pas accès à ce client.",
  "You cannot access this transaction.": "Vous n'avez pas accès à cette transaction.",
  "No active account found with the given credentials": "Email ou mot de passe incorrect.",
  "Given token not valid for any token type": "Votre session a expiré.",
  "Authentication credentials were not provided.": "Authentification requise.",
  "You do not have permission to perform this action.": "Vous n'avez pas la permission d'effectuer cette action.",
  "Not found.": "Ressource introuvable.",
  "This field is required.": "Ce champ est obligatoire.",
  "This field may not be blank.": "Ce champ ne peut pas être vide.",
  "This field may not be null.": "Ce champ est obligatoire.",
  "Enter a valid email address.": "Adresse email invalide.",
  "A valid number is required.": "Montant invalide.",
  "client with this phone number already exists.": "Un client utilise déjà ce numéro de téléphone.",
  "client with this email already exists.": "Un client utilise déjà cette adresse email.",
  "client with this identity document number already exists.": "Ce numéro de pièce est déjà enregistré.",
};

export function translateMessage(message: string): string {
  if (MESSAGE_FR[message]) return MESSAGE_FR[message];
  if (/^No \w+ matches the given query\.?$/.test(message)) return "Ressource introuvable.";
  if (/^Date has wrong format/.test(message)) return "Format de date invalide.";
  if (/^"[^"]+" is not a valid choice\.$/.test(message)) return "Valeur non autorisée.";
  if (/^Ensure that there are no more than \d+ digits in total\.$/.test(message)) return "Montant trop élevé.";
  const wait = /^(?:Requête ralentie|Request was throttled).*?(\d+)/.exec(message);
  if (wait) return `Trop de tentatives. Réessayez dans ${wait[1]} secondes.`;
  return message;
}

export function parseErrorPayload(payload: unknown): {
  message: string | null;
  fieldErrors: FieldErrors;
  code?: ApiErrorCode;
  reason?: string;
} {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    const list = toStringList(payload).map(translateMessage);
    return { message: list[0] ?? null, fieldErrors: {} };
  }

  const record = payload as Record<string, unknown>;
  const fieldErrors: FieldErrors = {};
  let message: string | null = null;
  let code: ApiErrorCode | undefined;
  let reason: string | undefined;

  for (const [key, value] of Object.entries(record)) {
    if (key === "detail") {
      message = toStringList(value).map(translateMessage)[0] ?? null;
    } else if (key === "code" && typeof value === "string") {
      if (record.source === "akiba-frontend") code = value as ApiErrorCode;
      else reason = value;
    } else if (key === "source" || key === "messages") {
      continue;
    } else {
      const list = toStringList(value).map(translateMessage);
      if (list.length) fieldErrors[key] = list;
    }
  }

  if (!message) {
    const general = fieldErrors.non_field_errors?.[0];
    const first = Object.values(fieldErrors)[0]?.[0];
    message = general ?? first ?? null;
  }

  return { message, fieldErrors, code, reason };
}

export function codeForStatus(status: number): ApiErrorCode {
  if (status === 400) return "validation";
  if (status === 401) return "unauthenticated";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 409) return "conflict";
  if (status === 429) return "rate_limited";
  if (status >= 500) return "server";
  return "unknown";
}

export const DEFAULT_MESSAGES: Record<ApiErrorCode, string> = {
  network: "Connexion impossible. Vérifiez votre réseau.",
  api_unconfigured: "L'application n'est reliée à aucun serveur AKIBA. Prévenez un administrateur.",
  api_unreachable: "Le serveur AKIBA ne répond pas. Réessayez dans un instant.",
  endpoint_unavailable: "Le serveur AKIBA doit être mis à jour pour cette fonction. Prévenez un administrateur.",
  session_expired: "Votre session a expiré. Reconnectez-vous.",
  access_expired: "Votre session doit être renouvelée.",
  unauthenticated: "Authentification requise.",
  forbidden: "Vous n'avez pas accès à cette ressource.",
  not_found: "Ressource introuvable.",
  validation: "Certaines informations sont invalides.",
  conflict: "Cette opération entre en conflit avec une opération existante.",
  rate_limited: "Trop de tentatives. Patientez une minute avant de réessayer.",
  timeout: "La réponse a pris trop de temps. Réessayez.",
  server: "Le serveur a rencontré une erreur.",
  unknown: "Une erreur inattendue est survenue.",
};
