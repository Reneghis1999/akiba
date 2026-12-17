import { forwardRef, useId, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/cn";

const control =
  "w-full rounded-[var(--radius-sm)] border bg-warm-white px-3 text-[15px] text-ink placeholder:text-ink-muted/70 " +
  "transition-colors outline-none focus:border-prune focus:ring-2 focus:ring-prune/15 " +
  "disabled:cursor-not-allowed disabled:bg-sand-light disabled:text-ink-muted";

export function controlClass(invalid?: boolean, className?: string) {
  return cn(control, invalid ? "border-danger/70 focus:border-danger focus:ring-danger/15" : "border-line", className);
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  function Input({ className, invalid, ...props }, ref) {
    return <input ref={ref} aria-invalid={invalid || undefined} className={controlClass(invalid, cn("h-11", className))} {...props} />;
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(
  function Textarea({ className, invalid, ...props }, ref) {
    return (
      <textarea
        ref={ref}
        aria-invalid={invalid || undefined}
        className={controlClass(invalid, cn("min-h-24 py-2.5 leading-relaxed", className))}
        {...props}
      />
    );
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }>(
  function Select({ className, invalid, children, ...props }, ref) {
    return (
      <div className="relative">
        <select
          ref={ref}
          aria-invalid={invalid || undefined}
          className={controlClass(invalid, cn("h-11 appearance-none pr-9", className))}
          {...props}
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
      </div>
    );
  },
);

/** Label + control + hint/error, wired with ids for screen readers. */
export function Field({
  label,
  hint,
  error,
  required,
  children,
  className,
  locked,
}: {
  label: string;
  hint?: React.ReactNode;
  error?: string;
  required?: boolean;
  locked?: boolean;
  className?: string;
  children: (props: { id: string; "aria-describedby"?: string; invalid: boolean }) => React.ReactNode;
}) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
        {label}
        {required && <span className="text-signal" aria-hidden>*</span>}
        {locked && (
          <span className="rounded-[3px] bg-sand px-1.5 py-px text-[10px] font-semibold uppercase tracking-wider text-prune">
            verrouillé
          </span>
        )}
      </label>
      {children({ id, "aria-describedby": describedBy, invalid: !!error })}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-[13px] text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[12.5px] text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
