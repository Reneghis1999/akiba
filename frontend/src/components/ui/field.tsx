"use client";

import { forwardRef, useId, useState, type InputHTMLAttributes, type SelectHTMLAttributes } from "react";
import { ChevronDown, CircleAlert, Eye, EyeOff, Lock } from "lucide-react";

import { cn } from "@/lib/cn";

export function controlClass(invalid?: boolean, className?: string) {
  return cn(
    "h-10 w-full rounded-control border bg-paper px-3 text-[14px] text-ink transition-colors outline-none placeholder:text-ink-soft/80 max-lg:h-11 max-md:text-[16px]",
    "focus:border-royal focus:ring-3 focus:ring-royal/15 disabled:cursor-not-allowed disabled:border-line disabled:bg-muted disabled:text-ink-soft",
    invalid ? "border-danger focus:border-danger focus:ring-danger/15" : "border-control",
    className,
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(function Input(
  { className, invalid, ...props },
  ref,
) {
  return <input ref={ref} aria-invalid={invalid || undefined} className={controlClass(invalid, className)} {...props} />;
});

/** Password with a show/hide switch. Pasting and password managers work as usual. */
export const PasswordInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(function PasswordInput(
  { className, ...props },
  ref,
) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="relative">
      <Input ref={ref} {...props} type={visible ? "text" : "password"} className={cn("pr-12", className)} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-control text-ink-soft hover:text-ink"
      >
        <Icon className="size-4" aria-hidden />
      </button>
    </div>
  );
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }>(function Select(
  { className, invalid, children, ...props },
  ref,
) {
  return (
    <div className={cn("relative", className)}>
      <select ref={ref} aria-invalid={invalid || undefined} className={controlClass(invalid, "appearance-none truncate pr-9")} {...props}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink-soft" aria-hidden />
    </div>
  );
});

/** Label, control, then hint or error, wired together for assistive technology. */
export function Field({
  label,
  hint,
  error,
  optional,
  locked,
  className,
  id: givenId,
  children,
}: {
  label: string;
  hint?: React.ReactNode;
  error?: string;
  optional?: boolean;
  locked?: boolean;
  className?: string;
  id?: string;
  children: (props: { id: string; "aria-describedby"?: string; invalid: boolean }) => React.ReactNode;
}) {
  const auto = useId();
  const id = givenId ?? auto;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
        {label}
        {optional && <span className="font-normal text-ink-soft">(facultatif)</span>}
        {locked && <Lock className="size-3.5 text-ink-soft" aria-label="Non modifiable" />}
      </label>
      {children({ id, "aria-describedby": describedBy, invalid: !!error })}
      {error ? (
        <p id={`${id}-error`} role="alert" className="flex items-start gap-1.5 text-[13px] text-danger">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[13px] text-ink-soft">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
