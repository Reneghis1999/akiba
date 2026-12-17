import type { DecimalString } from "@/types/api";

/**
 * Exact money arithmetic on DRF decimal strings, using integer cents (bigint).
 * FCFA has no sub-unit in practice, but the backend stores 2 decimals.
 */

const DECIMAL = /^-?\d+(\.\d{1,2})?$/;

export function toCents(value: DecimalString | number): bigint {
  const s = typeof value === "number" ? value.toFixed(2) : value.trim();
  if (!DECIMAL.test(s)) throw new Error(`Montant invalide: ${s}`);
  const negative = s.startsWith("-");
  const [int = "0", frac = ""] = s.replace("-", "").split(".");
  const cents = BigInt(int) * 100n + BigInt((frac + "00").slice(0, 2));
  return negative ? -cents : cents;
}

export function fromCents(cents: bigint): DecimalString {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const int = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, "0");
  return `${negative ? "-" : ""}${int}.${frac}`;
}

function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
}

/** "1500.00" → "1 500 FCFA" ; "1500.50" → "1 500,50 FCFA" */
export function formatAmount(value: DecimalString | bigint, opts: { currency?: boolean; signed?: boolean } = {}): string {
  const cents = typeof value === "bigint" ? value : toCents(value);
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const int = groupThousands((abs / 100n).toString());
  const frac = abs % 100n;
  const body = frac === 0n ? int : `${int},${frac.toString().padStart(2, "0")}`;
  const sign = negative ? "−" : opts.signed && cents > 0n ? "+" : "";
  return `${sign}${body}${opts.currency === false ? "" : "\u00a0FCFA"}`;
}

/** Normalises user input ("15 000", "15000,5") into a DRF decimal string, or null. */
export function parseAmountInput(input: string): DecimalString | null {
  const cleaned = input.replace(/[\s\u00a0\u202f]/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return fromCents(toCents(cleaned));
}

/** Backend limit: DecimalField(max_digits=12, decimal_places=2) → < 10 000 000 000. */
/** Per-operation ceiling enforced by Django (AKIBA_MAX_OPERATION_AMOUNT = 10 000 000 FCFA). */
export const MAX_AMOUNT_CENTS = 1_000_000_000n;
