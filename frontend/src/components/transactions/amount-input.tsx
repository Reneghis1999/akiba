"use client";

import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from "react";

import { cn } from "@/lib/cn";
import { groupAmountInput } from "@/lib/money";

/** Large amount field that groups thousands while typing and keeps the caret where it was. */
export const AmountInput = forwardRef<
  HTMLInputElement,
  { value: string; onChange: (value: string) => void; invalid?: boolean } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">
>(function AmountInput({ value, onChange, invalid, className, ...props }, outer) {
  const ref = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  useImperativeHandle(outer, () => ref.current!);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node || caret.current === null || document.activeElement !== node) return;
    // Put the caret back after the same number of significant characters.
    let position = 0;
    let seen = 0;
    while (position < value.length && seen < caret.current) {
      if (!/\s/.test(value[position]!)) seen += 1;
      position += 1;
    }
    node.setSelectionRange(position, position);
    caret.current = null;
  }, [value]);

  return (
    <div className="relative">
      <input
        ref={ref}
        inputMode="decimal"
        autoComplete="off"
        value={value}
        onChange={(e) => {
          const at = e.target.selectionStart ?? e.target.value.length;
          caret.current = e.target.value.slice(0, at).replace(/\s/g, "").length;
          onChange(groupAmountInput(e.target.value));
        }}
        aria-invalid={invalid || undefined}
        className={cn(
          "figure h-16 w-full rounded-control border bg-paper pr-20 pl-4 text-[32px] outline-none focus:ring-3",
          invalid ? "border-danger focus:ring-danger/15" : "border-control focus:border-royal focus:ring-royal/15",
          className,
        )}
        {...props}
      />
      <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 font-medium text-ink-soft" aria-hidden>
        FCFA
      </span>
    </div>
  );
});
