import { describe, expect, it } from "vitest";

import { counterpartyItems, dayKey, describeOperation, formatPhone, isMoneyIn } from "./format";

describe("formatPhone", () => {
  it("groups Togolese numbers by two", () => {
    expect(formatPhone("+22890123456")).toBe("+228\u00a090\u00a012\u00a034\u00a056");
    expect(formatPhone("90123456")).toBe("90\u00a012\u00a034\u00a056");
  });

  it("leaves other international numbers as recorded", () => {
    expect(formatPhone("+33612345678")).toBe("+33612345678");
  });
});

describe("transfers", () => {
  const counterparty = { full_name: "Clémence Mensah", phone_ending: "5566" };

  it("names the other client, from each side", () => {
    expect(describeOperation({ transaction_type: "TRANSFER_OUT", counterparty })).toBe("Transfert à Clémence Mensah");
    expect(describeOperation({ transaction_type: "TRANSFER_IN", counterparty })).toBe("Transfert de Clémence Mensah");
    expect(describeOperation({ transaction_type: "DEPOSIT", counterparty: null })).toBe("Dépôt");
  });

  it("adds a line to the receipt for a transfer only", () => {
    expect(counterpartyItems({ transaction_type: "TRANSFER_OUT", counterparty })).toEqual([{ label: "Bénéficiaire", value: "Clémence Mensah, tél. finissant par 5566" }]);
    expect(counterpartyItems({ transaction_type: "TRANSFER_IN", counterparty })[0]?.label).toBe("Expéditeur");
    expect(counterpartyItems({ transaction_type: "WITHDRAWAL", counterparty: null })).toEqual([]);
  });

  it("puts each type in the right column", () => {
    expect((["DEPOSIT", "TRANSFER_IN", "WITHDRAWAL", "TRANSFER_OUT"] as const).map(isMoneyIn)).toEqual([true, true, false, false]);
  });
});

describe("dayKey", () => {
  it("counts the day in Lomé, not in the computer's timezone", () => {
    expect(dayKey("2026-03-01T23:30:00-05:00")).toBe("2026-03-02");
  });
});
