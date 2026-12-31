import { cn } from "@/lib/cn";

/**
 * AKIBA mark: an "A" whose crossbar is a coin slot.
 * "Akiba" is Swahili for savings, reserve.
 */
export function LogoMark({ className, inverse }: { className?: string; inverse?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8 shrink-0", className)} aria-hidden focusable="false">
      <rect width="32" height="32" rx="6" fill={inverse ? "#FFFFFF" : "#1E3A8A"} />
      <path d="M8 24.5 16 7l8 17.5" fill="none" stroke={inverse ? "#1E3A8A" : "#FFFFFF"} strokeWidth="3.4" strokeLinecap="square" />
      <rect x="10" y="17.2" width="12" height="3.2" fill={inverse ? "#A16207" : "#F2BE4B"} />
    </svg>
  );
}

export function Logo({ className, inverse }: { className?: string; inverse?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark inverse={inverse} className="size-7" />
      <span className={cn("text-[17px] leading-none font-bold tracking-[0.02em]", inverse ? "text-paper" : "text-ink")}>AKIBA</span>
    </span>
  );
}
