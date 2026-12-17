import { describe, expect, it } from "vitest";

import { filterByPeriod, statementToCsv, summarize } from "./statement";
import type { Transaction } from "@/types/api";

const tx = (
  id: string,
  type: Transaction["transaction_type"],
  amount: string,
  created_at: string,
  balance_before = "0.00",
  balance_after = "0.00",
): Transaction => ({
  id,
  reference: `AKB-${id.toUpperCase()}`,
  wallet: "w",
  client: { id: "c", first_name: "Afi", last_name: "Mensah", full_name: "Afi Mensah", phone_number: "+22890000000", is_active: true },
  performed_by: { id: "u", first_name: "Kossi", last_name: "Agbo", full_name: "Kossi Agbo", email: "k@akiba.test", role: "AGENT" },
  transaction_type: type,
  amount,
  balance_before,
  balance_after,
  created_at,
});

const data = [
  tx("d", "DEPOSIT", "999.00", "2026-11-30T23:59:59Z", "0.00", "999.00"),
  tx("a", "DEPOSIT", "10000.00", "2026-12-01T08:00:00Z", "999.00", "10999.00"),
  tx("b", "WITHDRAWAL", "2500.50", "2026-12-02T23:30:00Z", "10999.00", "8498.50"), // still Dec 2 in Lomé (UTC+0)
  tx("c", "DEPOSIT", "0.50", "2026-12-03T10:00:00Z", "8498.50", "8499.00"),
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
    expect(s.openingBalance).toBe(99900n);
    expect(s.closingBalance).toBe(849900n);
    expect(s.openingBalance + s.netFlow).toBe(s.closingBalance);
  });

  it("uses the fallback opening balance for an empty period", () => {
    const s = summarize([], 12345n);
    expect(s.openingBalance).toBe(12345n);
    expect(s.closingBalance).toBe(12345n);
  });

  it("exports a safe CSV", () => {
    const s = summarize([tx("x", "WITHDRAWAL", "5.00", "2026-12-01T08:00:00Z", "5.00", "0.00")]);
    const csv = statementToCsv(s, {
      clientName: '=HYPERLINK("evil")',
      clientId: "c",
      period: { from: "2026-12-01", to: "2026-12-31" },
      generatedAt: new Date("2026-12-17T10:00:00Z"),
    });
    expect(csv.startsWith("\ufeff")).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""evil"")"`);
    expect(csv).toContain(";Retrait;-5.00;0.00;Kossi Agbo");
    expect(csv).toContain("AKB-X;");
    expect(csv).toContain("Total retraits (FCFA);5.00");
  });
});
