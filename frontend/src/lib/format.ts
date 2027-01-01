import type { Transaction, TransactionType } from "@/types/api";

const TZ = "Africa/Lome";

const dateFmt = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", year: "numeric", timeZone: TZ });
const dateLongFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: TZ });
const timeFmt = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const dateTimeFmt = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  timeZone: TZ,
});
const birthFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export const formatDate = (iso: string) => dateFmt.format(new Date(iso));
export const formatDateLong = (date: Date) => dateLongFmt.format(date);
export const formatTime = (iso: string) => timeFmt.format(new Date(iso));
export const formatDateTime = (iso: string) => dateTimeFmt.format(new Date(iso));
/** Plain dates (birth_date) have no timezone: format them as UTC to avoid day shifts. */
export const formatPlainDate = (isoDate: string) => birthFmt.format(new Date(`${isoDate}T00:00:00Z`));

/** Local calendar day (YYYY-MM-DD) of an ISO datetime, in the backend's timezone. */
export function dayKey(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export function relativeDay(iso: string): string {
  const today = dayKey(new Date());
  const key = dayKey(iso);
  if (key === today) return `Aujourd'hui à ${formatTime(iso)}`;
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (key === dayKey(y)) return `Hier à ${formatTime(iso)}`;
  return `${formatDate(iso)} à ${formatTime(iso)}`;
}

export function fullName(p: { first_name: string; last_name: string }): string {
  return `${p.first_name} ${p.last_name}`.trim();
}

export function initials(p: { first_name: string; last_name: string }): string {
  return `${p.first_name.charAt(0)}${p.last_name.charAt(0)}`.toUpperCase() || "··";
}

/** Short visual form of a UUID reference (the full UUID stays the reference). */
export function shortRef(uuid: string): string {
  return uuid.replace(/-/g, "").slice(0, 8).toUpperCase();
}

export const TYPE_LABEL = { DEPOSIT: "Dépôt", WITHDRAWAL: "Retrait", TRANSFER_OUT: "Transfert envoyé", TRANSFER_IN: "Transfert reçu" } as const;

export const isMoneyIn = (type: TransactionType) => type === "DEPOSIT" || type === "TRANSFER_IN";

/** "Dépôt", "Retrait", "Transfert à Afi Mensah" or "Transfert de Kodjo Ade". */
export function describeOperation(t: Pick<Transaction, "transaction_type" | "counterparty">): string {
  if (!t.counterparty) return TYPE_LABEL[t.transaction_type];
  return `Transfert ${isMoneyIn(t.transaction_type) ? "de" : "à"} ${t.counterparty.full_name}`;
}

/** The line that names the other client on a receipt or a detail page; nothing for a deposit or a withdrawal. */
export function counterpartyItems(t: Pick<Transaction, "transaction_type" | "counterparty">): { label: string; value: string }[] {
  if (!t.counterparty) return [];
  const { full_name, phone_ending } = t.counterparty;
  return [{ label: isMoneyIn(t.transaction_type) ? "Expéditeur" : "Bénéficiaire", value: `${full_name}, tél. finissant par ${phone_ending}` }];
}

export const GENDER_LABEL = { MALE: "Homme", FEMALE: "Femme" } as const;
export const DOCUMENT_LABEL = { NATIONAL_ID: "Carte nationale d'identité", PASSPORT: "Passeport" } as const;
export const ROLE_LABEL = { ADMIN: "Administrateur", AGENT: "Agent" } as const;

/** "+22890123456" → "+228 90 12 34 56". Numbers of another country keep their own digits, grouped by two. */
export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  const code = digits.startsWith("228") && digits.length === 11 ? "228" : "";
  const local = digits.slice(code.length);
  if (phone.startsWith("+") && !code) return phone;
  const pairs = local.length % 2 ? [local.slice(0, 1), ...(local.slice(1).match(/../g) ?? [])] : (local.match(/../g) ?? [local]);
  return [code && `+${code}`, ...pairs].filter(Boolean).join("\u00a0");
}
