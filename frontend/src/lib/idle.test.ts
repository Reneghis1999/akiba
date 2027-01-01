import { describe, expect, it } from "vitest";

import { IDLE_MS, WARNING_MS, idleState } from "./idle";

describe("idleState", () => {
  const last = 1_000_000;

  it("leaves someone at work alone", () => {
    expect(idleState(last, last)).toEqual({ state: "active" });
    expect(idleState(last, last + IDLE_MS - WARNING_MS - 1)).toEqual({ state: "active" });
  });

  it("warns during the last minute", () => {
    expect(idleState(last, last + IDLE_MS - WARNING_MS)).toEqual({ state: "warning", secondsLeft: 60 });
    expect(idleState(last, last + IDLE_MS - 1)).toEqual({ state: "warning", secondsLeft: 1 });
  });

  it("ends the session, also when the computer slept through the warning", () => {
    expect(idleState(last, last + IDLE_MS)).toEqual({ state: "idle" });
    expect(idleState(last, last + 9 * 3_600_000)).toEqual({ state: "idle" });
  });
});
