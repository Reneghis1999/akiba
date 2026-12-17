import { describe, expect, it } from "vitest";

import { parseErrorPayload } from "./api-error";

describe("parseErrorPayload", () => {
  it("reads DRF detail", () => {
    expect(parseErrorPayload({ detail: "Not found." }).message).toBe("Ressource introuvable.");
  });

  it("reads field errors and translates them", () => {
    const r = parseErrorPayload({ amount: ["Insufficient balance."] });
    expect(r.fieldErrors.amount).toEqual(["Solde insuffisant pour ce retrait."]);
    expect(r.message).toBe("Solde insuffisant pour ce retrait.");
  });

  it("handles string field errors (ClientSerializer.validate)", () => {
    const r = parseErrorPayload({ gender: "Ce champ ne peut pas être modifié après création." });
    expect(r.fieldErrors.gender).toEqual(["Ce champ ne peut pas être modifié après création."]);
  });

  it("only trusts codes emitted by the BFF", () => {
    expect(parseErrorPayload({ detail: "x", code: "token_not_valid" }).code).toBeUndefined();
    expect(parseErrorPayload({ detail: "x", code: "endpoint_unavailable", source: "akiba-frontend" }).code).toBe(
      "endpoint_unavailable",
    );
  });

  it("translates unique-constraint messages", () => {
    const r = parseErrorPayload({ phone_number: ["client with this phone number already exists."] });
    expect(r.fieldErrors.phone_number?.[0]).toBe("Un client utilise déjà ce numéro de téléphone.");
  });
});
