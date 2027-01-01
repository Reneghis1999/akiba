"use client";

import { useState } from "react";

import { cn } from "@/lib/cn";
import { niceScale } from "@/lib/chart-scale";
import { formatAmount } from "@/lib/money";
import { formatCount, plural } from "@/lib/plural";
import { Table, Td, Th } from "@/components/ui/table";
import type { DailyActivity } from "@/types/api";

const fmt = (options: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", ...options });
  return (iso: string) => f.format(new Date(`${iso}T12:00:00Z`));
};
const longDay = fmt({ weekday: "long", day: "numeric", month: "long" });
const shortDay = fmt({ day: "numeric", month: "short" });
const dayNumber = fmt({ day: "numeric" });

export const hasActivity = (data: DailyActivity[] | undefined): data is DailyActivity[] => !!data?.some((d) => Number(d.deposits) > 0 || Number(d.withdrawals) > 0);

/**
 * Cash in and out of the counter, around a zero line: deposits rise, withdrawals fall, on one scale.
 * The line above the plot always spells out the selected day, so nothing depends
 * on hovering or on colour. Numbers are only used to size the bars.
 */
export function ActivityChart({ data }: { data: DailyActivity[] }) {
  const [selected, setSelected] = useState(data.length - 1);
  const [table, setTable] = useState(false);
  const day = data[Math.min(selected, data.length - 1)]!;

  const up = niceScale(Math.max(...data.map((d) => Number(d.deposits))));
  const down = niceScale(Math.max(...data.map((d) => Number(d.withdrawals))));
  const step = Math.max(up.step, down.step);
  const top = step * Math.ceil(up.top / step || 0);
  const bottom = step * Math.ceil(down.top / step || 0);
  const span = top + bottom || 1;
  const zero = (top / span) * 100;
  const lines: number[] = [];
  for (let v = top; v >= -bottom; v -= step) lines.push(v);

  // A transfer moves no cash: it is told in words, without a bar.
  const transfers = data.some((d) => Number(d.transfers) > 0);

  const move = (delta: number) => setSelected((s) => Math.max(0, Math.min(data.length - 1, s + delta)));

  return (
    <figure>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <span aria-live="polite" className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
          <span className="font-medium first-letter:uppercase">{longDay(day.date)}</span>
          <span className="tabular inline-flex items-center gap-1.5">
            <span aria-hidden className="h-3 w-2 bg-[var(--chart-deposit)]" /> Dépôts <strong className="font-semibold">{formatAmount(day.deposits)}</strong>
          </span>
          <span className="tabular inline-flex items-center gap-1.5">
            <span aria-hidden className="h-3 w-2 bg-[var(--chart-withdrawal)]" /> Retraits <strong className="font-semibold">{formatAmount(day.withdrawals)}</strong>
          </span>
          {transfers && (
            <span className="tabular">
              Transferts <strong className="font-semibold">{formatAmount(day.transfers)}</strong>
            </span>
          )}
          <span className="tabular text-ink-soft">{plural(day.count, "opération")}</span>
        </span>
        <button type="button" onClick={() => setTable((t) => !t)} aria-pressed={table} className="text-[13px] font-medium text-royal underline-offset-4 hover:underline max-lg:-my-3 max-lg:py-3">
          {table ? "Voir le graphique" : "Voir les chiffres"}
        </button>
      </figcaption>

      {table ? (
        <div className="mt-3">
          <Table label="Dépôts et retraits par jour">
            <thead>
              <tr>
                <Th>Jour</Th>
                <Th right movement="deposit">
                  Dépôts
                </Th>
                <Th right movement="withdrawal">
                  Retraits
                </Th>
                {transfers && <Th right>Transferts</Th>}
                <Th right>Opérations</Th>
              </tr>
            </thead>
            <tbody>
              {[...data].reverse().map((d) => (
                <tr key={d.date}>
                  <Td className="h-9 whitespace-nowrap">{shortDay(d.date)}</Td>
                  <Td right movement="deposit" className="h-9 whitespace-nowrap">{formatAmount(d.deposits)}</Td>
                  <Td right movement="withdrawal" className="h-9 whitespace-nowrap">{formatAmount(d.withdrawals)}</Td>
                  {transfers && <Td right className="h-9 whitespace-nowrap">{formatAmount(d.transfers)}</Td>}
                  <Td right className="h-9">{formatCount(d.count)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      ) : (
        <div
          role="slider"
          tabIndex={0}
          aria-label="Jour affiché"
          aria-valuemin={1}
          aria-valuemax={data.length}
          aria-valuenow={selected + 1}
          aria-valuetext={`${longDay(day.date)} : dépôts ${formatAmount(day.deposits)}, retraits ${formatAmount(day.withdrawals)}${transfers ? `, transferts ${formatAmount(day.transfers)}` : ""}`}
          onKeyDown={(e) => {
            const delta = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, Home: -data.length, End: data.length }[e.key];
            if (delta === undefined) return;
            e.preventDefault();
            move(delta);
          }}
          className="mt-4 rounded-control"
        >
          <div className="flex h-[220px]" aria-hidden>
            <div className="relative w-16 shrink-0 text-right text-[12px] text-ink-soft sm:w-20">
              {lines.map((v) => (
                <span key={v} className="tabular absolute right-3 -translate-y-1/2 whitespace-nowrap" style={{ top: `${((top - v) / span) * 100}%` }}>
                  {formatCount(Math.abs(v))}
                </span>
              ))}
            </div>
            <div className="relative flex-1" onMouseLeave={() => setSelected(data.length - 1)}>
              {lines.map((v) => (
                <span key={v} className={cn("absolute inset-x-0 h-px", v === 0 ? "z-10 bg-ink" : "bg-line")} style={{ top: `${((top - v) / span) * 100}%` }} />
              ))}
              <div className="absolute inset-0 flex">
                {data.map((d, i) => (
                  <div
                    key={d.date}
                    onMouseEnter={() => setSelected(i)}
                    onClick={() => setSelected(i)}
                    className={cn("relative h-full flex-1", i === selected && "bg-royal-wash/70")}
                  >
                    <span
                      className="absolute left-1/2 w-[56%] max-w-7 -translate-x-1/2 rounded-t-[4px] bg-[var(--chart-deposit)]"
                      style={{ bottom: `${100 - zero}%`, height: `max(${(Number(d.deposits) / span) * 100}%, ${Number(d.deposits) > 0 ? "2px" : "0px"})` }}
                    />
                    <span
                      className="absolute left-1/2 w-[56%] max-w-7 -translate-x-1/2 rounded-b-[4px] bg-[var(--chart-withdrawal)]"
                      style={{ top: `${zero}%`, height: `max(${(Number(d.withdrawals) / span) * 100}%, ${Number(d.withdrawals) > 0 ? "2px" : "0px"})` }}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-2 flex pl-16 text-[12px] text-ink-soft sm:pl-20" aria-hidden>
            {data.map((d, i) => (
              <span key={d.date} className={cn("tabular flex-1 text-center whitespace-nowrap", i === selected && "font-semibold text-ink")}>
                <span className="sm:hidden">{i % 2 === (data.length - 1) % 2 ? dayNumber(d.date) : ""}</span>
                <span className="max-sm:hidden">{i === 0 || dayNumber(d.date) === "1" ? shortDay(d.date) : dayNumber(d.date)}</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </figure>
  );
}
