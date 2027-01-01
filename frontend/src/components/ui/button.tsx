import { forwardRef, type ButtonHTMLAttributes } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";

import { cn } from "@/lib/cn";

type Variant = "primary" | "withdrawal" | "transfer" | "outline" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-control font-medium whitespace-nowrap select-none " +
  "transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45 aria-disabled:opacity-45";

const variants: Record<Variant, string> = {
  primary: "bg-royal text-paper hover:bg-royal-deep active:bg-royal-deep",
  withdrawal: "bg-brass text-paper hover:bg-brass-deep active:bg-brass-deep",
  transfer: "bg-ink text-paper hover:bg-ink/85 active:bg-ink/85",
  outline: "border border-control bg-paper text-ink hover:bg-muted active:bg-muted",
  ghost: "text-ink hover:bg-muted active:bg-muted",
  danger: "bg-danger text-paper hover:bg-[#991b1b]",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] max-lg:h-11",
  md: "h-10 px-4 text-[14px] max-lg:h-11",
  lg: "h-12 px-5 text-[16px]",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading = false, className, children, disabled, type = "button", ...props },
  ref,
) {
  return (
    <button ref={ref} type={type} className={buttonClass(variant, size, className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});

export function ButtonLink({ href, variant, size, className, children, ...props }: { variant?: Variant; size?: Size } & React.ComponentProps<typeof Link>) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)} {...props}>
      {children}
    </Link>
  );
}

/** Square icon button. `label` is mandatory: it is the accessible name and the tooltip. */
export const IconButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { label: string }>(function IconButton(
  { label, className, children, type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn("inline-grid size-9 shrink-0 place-items-center rounded-control text-ink-soft transition-colors hover:bg-muted hover:text-ink max-md:size-11", className)}
      {...props}
    >
      {children}
    </button>
  );
});
