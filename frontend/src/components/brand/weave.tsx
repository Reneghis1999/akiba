import { useId } from "react";

import { cn } from "@/lib/cn";

/** The "A" of the logo on a 16 × 24 tile. */
const LEGS = "M0 20.75 8 3.25l8 17.5";
const SLOT = { x: 2, y: 13.85, width: 12, height: 2.9 };
/** Side by side, the legs join into one zigzag. It overflows the tile by a hair, hence the rows above and below. */
const ZIGZAG = [-24, 0, 24].map((y) => `M-8 ${3.25 + y}l8 17.5 8-17.5 8 17.5 8-17.5`).join("");

/**
 * Cloth of the cover: the AKIBA mark repeated tone on tone, centred on the box.
 * `scale` is the width of a tile divided by 16; `lit` brings out the mark in the middle.
 */
export function Weave({ scale, lit = false, className }: { scale: number; lit?: boolean; className?: string }) {
  const id = useId();
  return (
    <svg aria-hidden focusable="false" width="100%" height="100%" className={cn("absolute inset-0", className)}>
      <defs>
        <pattern id={id} width="16" height="24" patternUnits="userSpaceOnUse">
          <path d={ZIGZAG} fill="none" stroke="var(--royal-deep)" strokeWidth="3.4" strokeMiterlimit="6" />
          <rect {...SLOT} fill="var(--royal-deep)" />
        </pattern>
      </defs>
      <svg x="50%" y="50%" overflow="visible">
        <g transform={`scale(${scale}) translate(-8 -12)`}>
          <rect x="-480" y="-480" width="960" height="960" fill={`url(#${id})`} opacity="0.6" />
          {lit && (
            <>
              <path d={LEGS} fill="none" stroke="var(--paper)" strokeWidth="3.4" strokeLinecap="square" />
              <rect {...SLOT} fill="var(--gold)" />
            </>
          )}
        </g>
      </svg>
    </svg>
  );
}
