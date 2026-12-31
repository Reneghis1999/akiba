import { describe, expect, it } from "vitest";

import { dayKey, formatPhone } from "./format";

describe("formatPhone", () => {
  it("groups Togolese numbers by two", () => {
    expect(formatPhone("+22890123456")).toBe("+228\u00a090\u00a012\u00a034\u00a056");
    expect(formatPhone("90123456")).toBe("90\u00a012\u00a034\u00a056");
  });

  it("leaves other international numbers as recorded", () => {
    expect(formatPhone("+33612345678")).toBe("+33612345678");
  });
});

describe("dayKey", () => {
  it("counts the day in Lomé, not in the computer's timezone", () => {
    expect(dayKey("2026-03-01T23:30:00-05:00")).toBe("2026-03-02");
  });
});
