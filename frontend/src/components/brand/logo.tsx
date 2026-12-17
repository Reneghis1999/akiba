import { cn } from "@/lib/cn";

/**
 * AKIBA mark — an "A" drawn as a vault roof, its crossbar a red deposit slot.
 * ("Akiba" — Swahili: savings, store of value.)
 */
export function LogoMark({ className, tone = "prune" }: { className?: string; tone?: "prune" | "sand" }) {
  const bg = tone === "prune" ? "#492D3B" : "#E8D9C4";
  const fg = tone === "prune" ? "#F5EFE6" : "#30202A";
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden focusable="false">
      <rect width="32" height="32" rx="7" fill={bg} />
      <path d="M8.5 24 16 7.5 23.5 24" fill="none" stroke={fg} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="10.6" y="17" width="10.8" height="3.2" rx="1.6" fill="#D74740" />
    </svg>
  );
}

export function Logo({ className, tone = "prune", withMark = true }: { className?: string; tone?: "prune" | "sand"; withMark?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      {withMark && <LogoMark tone={tone} />}
      <span
        className={cn(
          "font-display text-[22px] leading-none font-bold tracking-[-0.045em]",
          tone === "prune" ? "text-prune" : "text-warm-white",
        )}
      >
        akiba
      </span>
    </span>
  );
}
