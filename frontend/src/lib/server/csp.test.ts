import { describe, expect, it } from "vitest";

import { contentSecurityPolicy } from "./csp";

describe("contentSecurityPolicy", () => {
  it("only runs scripts carrying the nonce", () => {
    const script = contentSecurityPolicy("abc", false).split("; ").find((d) => d.startsWith("script-src"));
    expect(script).toBe("script-src 'self' 'nonce-abc' 'strict-dynamic'");
  });

  it("names no other site and allows nothing inline in production", () => {
    const policy = contentSecurityPolicy("abc", false);
    expect(policy).not.toMatch(/https?:|\*|unsafe/);
    expect(policy).toContain("frame-ancestors 'none'");
  });
});
