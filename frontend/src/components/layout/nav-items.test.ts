import { describe, expect, it } from "vitest";

import { isActive, navFor } from "./nav-items";

const labels = (role: "ADMIN" | "AGENT") => navFor(role).flat().map((i) => i.label);

describe("navigation", () => {
  it("gives an ADMIN every entry, in the order of the brief", () => {
    expect(labels("ADMIN")).toEqual(["Vue d'ensemble", "Clients", "Transactions", "Agents", "Express", "Documents", "Profil"]);
  });

  it("hides Agents from an AGENT", () => {
    expect(labels("AGENT")).toEqual(["Vue d'ensemble", "Clients", "Transactions", "Express", "Documents", "Profil"]);
  });

  it("keeps a section active on its sub-pages, except the overview", () => {
    expect(isActive("/dashboard/clients/new", { href: "/dashboard/clients" })).toBe(true);
    expect(isActive("/dashboard/clients", { href: "/dashboard", exact: true })).toBe(false);
  });
});
