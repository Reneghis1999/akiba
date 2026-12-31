import { describe, expect, it } from "vitest";

import { matchPreset, presetPeriod } from "./periods";

describe("presetPeriod", () => {
  it("covers whole calendar periods up to today", () => {
    expect(presetPeriod("month", "2026-03-15")).toEqual({ date_from: "2026-03-01", date_to: "2026-03-15" });
    expect(presetPeriod("year", "2026-03-15")).toEqual({ date_from: "2026-01-01", date_to: "2026-03-15" });
  });

  it("ends last month on its real last day, across years and leap years", () => {
    expect(presetPeriod("last_month", "2026-01-05")).toEqual({ date_from: "2025-12-01", date_to: "2025-12-31" });
    expect(presetPeriod("last_month", "2028-03-31")).toEqual({ date_from: "2028-02-01", date_to: "2028-02-29" });
  });

  it("counts 90 days including today", () => {
    const p = presetPeriod("90d", "2026-03-31");
    expect(p).toEqual({ date_from: "2026-01-01", date_to: "2026-03-31" });
  });

  it("recognises a preset from its dates", () => {
    expect(matchPreset({ date_from: "2026-03-01", date_to: "2026-03-15" }, "2026-03-15")).toBe("month");
    expect(matchPreset({ date_from: "2026-03-02", date_to: "2026-03-15" }, "2026-03-15")).toBeNull();
  });
});
