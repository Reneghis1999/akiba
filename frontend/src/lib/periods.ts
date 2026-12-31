import { dayKey } from "./format";
import type { Period } from "./documents";

export type PeriodPreset = "month" | "last_month" | "90d" | "year";

export const PERIOD_LABEL: Record<PeriodPreset, string> = {
  month: "Ce mois-ci",
  last_month: "Mois dernier",
  "90d": "90 jours",
  year: "Cette année",
};

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Calendar periods counted on the business day of Lomé, whatever the computer's own timezone. */
export function presetPeriod(preset: PeriodPreset, today: string = dayKey(new Date())): Period {
  const [y, m] = today.split("-").map(Number) as [number, number, number];
  switch (preset) {
    case "month":
      return { date_from: `${today.slice(0, 7)}-01`, date_to: today };
    case "last_month":
      return { date_from: iso(new Date(Date.UTC(y, m - 2, 1))), date_to: iso(new Date(Date.UTC(y, m - 1, 0))) };
    case "90d": {
      const start = new Date(`${today}T00:00:00Z`);
      start.setUTCDate(start.getUTCDate() - 89);
      return { date_from: iso(start), date_to: today };
    }
    case "year":
      return { date_from: `${y}-01-01`, date_to: today };
  }
}

export function matchPreset(period: Period, today?: string): PeriodPreset | null {
  return (
    (Object.keys(PERIOD_LABEL) as PeriodPreset[]).find((p) => {
      const candidate = presetPeriod(p, today);
      return candidate.date_from === period.date_from && candidate.date_to === period.date_to;
    }) ?? null
  );
}
