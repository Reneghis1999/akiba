import { describe, expect, it } from "vitest";

import { filterByPeriod, statementToCsv, summarize } from "./statement";
import type { Transaction } from "@/types/api";

const tx = (id: string, type: Transaction["transaction_type"], amount: string, created_at: string): Transaction => ({
  id,
  wallet: "w",
  client: "c",
  performed_by: "u",
  transaction_type: type,
  amount,
  created_at,
});

const data = [
  tx("a", "DEPOSIT", "10000.00", "2026-12-01T08:00:00Z"),
  tx("b", "WITHDRAWAL", "2500.50", "2026-12-02T23:30:00Z"), // still Dec 2 in Lomé (UTC+0)
  tx("c", "DEPOSIT", "0.50", "2026-12-03T10:00:00Z"),
  tx("d", "DEPOSIT", "999.00", "2026-11-30T23:59:59Z"),
];

describe("statement", () => {
  it("filters inclusively by Lomé calendar day", () => {
    const r = filterByPeriod(data, { from: "2026-12-01", to: "2026-12-02" });
    expect(r.map((t) => t.id).sort()).toEqual(["a", "b"]);
  });

  it("summarises totals exactly", () => {
    const s = summarize(filterByPeriod(data, { from: "2026-12-01", to: "2026-12-31" }));
    expect(s.count).toBe(3);
    expect(s.totalDeposits).toBe(1000050n);
    expect(s.totalWithdrawals).toBe(250050n);
    expect(s.netFlow).toBe(750000n);
    expect(s.transactions[0]?.id).toBe("a");
  });

  it("exports a safe CSV", () => {
    const s = summarize([tx("x", "WITHDRAWAL", "5.00", "2026-12-01T08:00:00Z")]);
    const csv = statementToCsv(s, {
      clientName: '=HYPERLINK("evil")',
      clientId: "c",
      period: { from: "2026-12-01", to: "2026-12-31" },
      generatedAt: new Date("2026-12-17T10:00:00Z"),
    });
    expect(csv.startsWith("\ufeff")).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""evil"")"`);
    expect(csv).toContain(";Retrait;-5.00;");
    expect(csv).toContain("Total retraits (FCFA);5.00");
  });
});
