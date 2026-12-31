import { describe, expect, it } from "vitest";

import { formatAmount, fromCents, groupAmountInput, parseAmountInput, toCents } from "./money";

describe("money", () => {
  it("converts DRF decimals to cents exactly", () => {
    expect(toCents("1500.00")).toBe(150000n);
    expect(toCents("0.1")).toBe(10n);
    expect(toCents("9999999999.99")).toBe(999999999999n);
    expect(toCents("-25.5")).toBe(-2550n);
  });

  it("round-trips", () => {
    expect(fromCents(toCents("12.30"))).toBe("12.30");
    expect(fromCents(-5n)).toBe("-0.05");
  });

  it("avoids float drift", () => {
    expect(fromCents(toCents("0.10") + toCents("0.20"))).toBe("0.30");
  });

  it("formats FCFA with French grouping", () => {
    expect(formatAmount("1500000.00")).toBe("1\u00a0500\u00a0000\u00a0FCFA");
    expect(formatAmount("1500.50")).toBe("1\u00a0500,50\u00a0FCFA");
    expect(formatAmount("0.00")).toBe("0\u00a0FCFA");
    expect(formatAmount(-150000n, { currency: false })).toBe("−1\u00a0500");
    expect(formatAmount("10.00", { signed: true })).toBe("+10\u00a0FCFA");
  });

  it("parses operator input", () => {
    expect(parseAmountInput("15 000")).toBe("15000.00");
    expect(parseAmountInput("15000,5")).toBe("15000.50");
    expect(parseAmountInput("12.345")).toBeNull();
    expect(parseAmountInput("-3")).toBeNull();
    expect(parseAmountInput("abc")).toBeNull();
  });

  it("rejects malformed decimals", () => {
    expect(() => toCents("1e5")).toThrow();
  });

  it("groups thousands while typing and leaves the rest to validation", () => {
    expect(groupAmountInput("100000")).toBe("100\u00a0000");
    expect(groupAmountInput("0025000")).toBe("25\u00a0000");
    expect(groupAmountInput("1500.5")).toBe("1\u00a0500,5");
    expect(groupAmountInput("12a")).toBe("12a");
    expect(parseAmountInput(groupAmountInput("1234567,89"))).toBe("1234567.89");
  });
});
