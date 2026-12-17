import { cn } from "@/lib/cn";

/**
 * AKIBA mark — an "A" drawn as a vault roof, its crossbar an emerald deposit slot.
 * ("Akiba" — Swahili: savings, store of value.)
 * tone "graphite": black mark for light surfaces · tone "mist": white mark for night surfaces.
 */
export function LogoMark({ className, tone = "graphite" }: { className?: string; tone?: "graphite" | "mist" }) {
  const bg = tone === "graphite" ? "#0A0A0A" : "#FFFFFF";
  const fg = tone === "graphite" ? "#FFFFFF" : "#0A0A0A";
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden focusable="false">
      <rect width="32" height="32" rx="7" fill={bg} />
      <path d="M8.5 24 16 7.5 23.5 24" fill="none" stroke={fg} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="10.6" y="17" width="10.8" height="3.2" rx="1.6" fill="#059669" />
    </svg>
  );
}

export function Logo({ className, tone = "graphite", withMark = true }: { className?: string; tone?: "graphite" | "mist"; withMark?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      {withMark && <LogoMark tone={tone} />}
      <span
        className={cn(
          "font-display text-[22px] leading-none font-semibold tracking-[-0.02em]",
          tone === "graphite" ? "text-night" : "text-paper",
        )}
      >
        akiba
      </span>
    </span>
  );
}
