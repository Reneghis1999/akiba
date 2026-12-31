import { describe, expect, it } from "vitest";

import { niceScale } from "./chart-scale";

describe("niceScale", () => {
  it("rounds up to readable steps and always covers the maximum", () => {
    expect(niceScale(261000)).toEqual({ step: 200000, top: 400000 });
    expect(niceScale(100000)).toEqual({ step: 50000, top: 100000 });
    expect(niceScale(0)).toEqual({ step: 0, top: 0 });
  });
});
