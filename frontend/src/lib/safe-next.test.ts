import { describe, expect, it } from "vitest";

import { safeNext } from "./safe-next";

describe("safeNext", () => {
  it("follows dashboard addresses only", () => {
    expect(safeNext("/dashboard/clients?q=ama")).toBe("/dashboard/clients?q=ama");
    expect(safeNext("/dashboard")).toBe("/dashboard");
  });

  it.each([null, "", "https://evil.example", "//evil.example", "/dashboardx", "/dashboard/\\evil.example", "/login"])("falls back for %s", (next) => {
    expect(safeNext(next)).toBe("/dashboard");
  });
});
