import { describe, expect, it } from "vitest";

import { buildReceiptPdf, buildStatementPdf } from "./documents";
import { summarize } from "./statement";
import type { Client, Transaction } from "@/types/api";

const summaryClient = {
  id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
  first_name: "Afi",
  last_name: "Mensah (Lomé)",
  full_name: "Afi Mensah (Lomé)",
  phone_number: "+22890000000",
  is_active: true,
};

const tx: Transaction = {
  id: "3f2a1c9e-4b7d-4e2a-9c1f-0a1b2c3d4e5f",
  reference: "AKB-7K2M9QX4HD",
  wallet: "11111111-2222-4333-8444-555555555555",
  client: summaryClient,
  performed_by: { id: "99999999-8888-4777-8666-555555555555", first_name: "Kossi", last_name: "Agbo", full_name: "Kossi Agbo", email: "k@akiba.test", role: "AGENT" },
  transaction_type: "WITHDRAWAL",
  amount: "15000.00",
  balance_before: "20000.00",
  balance_after: "5000.00",
  created_at: "2026-12-17T09:41:00Z",
};

const client = { ...summaryClient } as unknown as Client;

function decode(bytes: Uint8Array) {
  return Array.from(bytes, (b) => String.fromCharCode(b)).join("");
}

describe("pdf documents", () => {
  it("builds a well-formed receipt with a valid xref table", () => {
    const pdf = decode(buildReceiptPdf({ transaction: tx, generatedAt: new Date("2026-12-17T10:00:00Z") }));
    expect(pdf.startsWith("%PDF-1.4")).toBe(true);
    expect(pdf.trimEnd().endsWith("%%EOF")).toBe(true);
    const startxref = Number(pdf.match(/startxref\n(\d+)/)?.[1]);
    expect(pdf.slice(startxref, startxref + 4)).toBe("xref");
    // every xref offset points at "N 0 obj"
    const entries = pdf.slice(startxref).split("\n").slice(3).filter((l) => / n $/.test(l));
    entries.forEach((line, i) => {
      const off = Number(line.slice(0, 10));
      expect(pdf.slice(off).startsWith(`${i + 1} 0 obj`)).toBe(true);
    });
    expect(pdf).toContain("RE\xc7U DE RETRAIT"); // WinAnsi Ç
    expect(pdf).toContain("AKB-7K2M9QX4HD");
    expect(pdf).toContain("Mensah \\(Lom\xe9\\)"); // escaped parentheses, é
  });

  it("paginates long statements", () => {
    const many = Array.from({ length: 80 }, (_, i) => ({ ...tx, id: `${i}`.padStart(8, "0") + tx.id.slice(8), transaction_type: (i % 2 ? "DEPOSIT" : "WITHDRAWAL") as Transaction["transaction_type"] }));
    const pdf = decode(
      buildStatementPdf(summarize(many), {
        client,
        walletId: tx.wallet,
        period: { from: "2026-12-01", to: "2026-12-31" },
        generatedAt: new Date(),
      }),
    );
    const count = Number(pdf.match(/\/Type \/Pages \/Kids \[[^\]]*\] \/Count (\d+)/)?.[1]);
    expect(count).toBeGreaterThan(1);
  });
});
