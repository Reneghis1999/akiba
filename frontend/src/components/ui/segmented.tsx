"use client";

import { useRef } from "react";

import { cn } from "@/lib/cn";

/** Exclusive choice between a few values. Arrow keys move the choice, like native radios. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (step: number) => {
    const i = Math.max(0, options.findIndex((o) => o.value === value));
    const next = (i + step + options.length) % options.length;
    onChange(options[next]!.value);
    ref.current?.querySelectorAll("button")[next]?.focus();
  };
  return (
    <div
      ref={ref}
      role="radiogroup"
      aria-label={label}
      className={cn("inline-flex h-10 items-stretch rounded-control border border-control bg-paper p-0.5 max-lg:h-11", className)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          e.preventDefault();
          move(1);
        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          e.preventDefault();
          move(-1);
        }
      }}
    >
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          tabIndex={value === o.value || (i === 0 && !options.some((x) => x.value === value)) ? 0 : -1}
          onClick={() => onChange(o.value)}
          className={cn(
            "relative flex-1 rounded-[2px] px-2 text-[13px] font-medium before:absolute before:-inset-y-1 before:inset-x-0 sm:px-3 whitespace-nowrap transition-colors",
            value === o.value ? "bg-ink text-paper" : "text-ink-soft hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
