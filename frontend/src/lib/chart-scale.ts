/** Rounds a maximum up to a readable axis step: 1, 2, 2.5 or 5 times a power of ten. */
export function niceScale(max: number, ticks = 2): { step: number; top: number } {
  if (max <= 0) return { step: 0, top: 0 };
  const rough = max / ticks;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough)!;
  return { step, top: step * Math.ceil(max / step) };
}
