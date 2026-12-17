"use client";

import { cn } from "@/lib/cn";
import { formatAmount, toCents } from "@/lib/money";
import type { DailyActivity } from "@/types/api";

const dayLabel = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC", weekday: "short", day: "numeric" });

/**
 * Daily deposits / withdrawals over the period returned by the API (Africa/Lome days).
 * Drawn only from real aggregates; the parent decides whether there is enough data to show it.
 */
export function ActivityChart({ data, className, tone = "light" }: { data: DailyActivity[]; className?: string; tone?: "light" | "night" }) {
  const max = data.reduce((m, d) => {
    const a = toCents(d.deposits);
    const b = toCents(d.withdrawals);
    return a > m ? a : b > m ? b : m;
  }, 0n);
  const pct = (v: string) => (max === 0n ? 0 : Number((toCents(v) * 1000n) / max) / 10);
  const night = tone === "night";

  return (
    <figure className={cn("w-full", className)}>
      <div className="flex h-36 items-end gap-[3px] sm:gap-1.5" aria-hidden>
        {data.map((d, i) => {
          const last = i === data.length - 1;
          return (
            <div key={d.date} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end">
              <div className="flex h-full items-end justify-center gap-[2px]">
                <span
                  className={cn("w-1/2 max-w-3 rounded-t-[2px]", night ? "bg-emerald-bright" : "bg-emerald")}
                  style={{ height: `${Math.max(pct(d.deposits), toCents(d.deposits) > 0n ? 2 : 0)}%` }}
                />
                <span
                  className={cn("w-1/2 max-w-3 rounded-t-[2px]", night ? "bg-paper/55" : "bg-night")}
                  style={{ height: `${Math.max(pct(d.withdrawals), toCents(d.withdrawals) > 0n ? 2 : 0)}%` }}
                />
              </div>
              <span className={cn("absolute inset-x-0 bottom-0 h-px", night ? "bg-night-line" : "bg-line")} />
              <span
                className={cn(
                  "pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded-[4px] px-2.5 py-1.5 text-[11.5px] leading-snug shadow-sm group-hover:block",
                  night ? "bg-paper text-ink" : "bg-night text-paper",
                )}
              >
                <span className="block font-medium capitalize">{dayLabel(d.date)}</span>
                <span className="block tabular">Dépôts {formatAmount(d.deposits)}</span>
                <span className="block tabular">Retraits {formatAmount(d.withdrawals)}</span>
                <span className="block opacity-70">{d.count} opération{d.count > 1 ? "s" : ""}</span>
              </span>
              {(i % 2 === data.length % 2 || last) && (
                <span className={cn("absolute top-full mt-1.5 w-full text-center font-mono text-[10px]", night ? "text-night-muted" : "text-ink-muted", last && "font-semibold")}>
                  {new Date(`${d.date}T12:00:00Z`).getUTCDate()}
                </span>
              )}
            </div>
          );
        })}
      </div>
      <figcaption className={cn("mt-7 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px]", night ? "text-night-muted" : "text-ink-muted")}>
        <span className="inline-flex items-center gap-1.5"><span className={cn("size-2 rounded-[2px]", night ? "bg-emerald-bright" : "bg-emerald")} />Dépôts</span>
        <span className="inline-flex items-center gap-1.5"><span className={cn("size-2 rounded-[2px]", night ? "bg-paper/55" : "bg-night")} />Retraits</span>
        <span>{data.length} derniers jours · heure de Lomé</span>
      </figcaption>
      <table className="sr-only">
        <caption>Activité quotidienne</caption>
        <thead>
          <tr><th scope="col">Jour</th><th scope="col">Dépôts</th><th scope="col">Retraits</th><th scope="col">Opérations</th></tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.date}><td>{d.date}</td><td>{formatAmount(d.deposits)}</td><td>{formatAmount(d.withdrawals)}</td><td>{d.count}</td></tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export function hasActivity(data: DailyActivity[] | undefined): data is DailyActivity[] {
  return !!data && data.some((d) => d.count > 0);
}
