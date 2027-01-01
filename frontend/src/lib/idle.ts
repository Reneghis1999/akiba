/**
 * Counters are shared: a session left alone signs itself out.
 * The time of the last action is kept in localStorage so that every AKIBA tab shares it, and
 * so that a browser reopened after lunch does not show the accounts of whoever left.
 */
export const IDLE_MINUTES = 15;
export const IDLE_MS = IDLE_MINUTES * 60_000;
export const WARNING_MS = 60_000;

const KEY = "akiba.last-action";
/** Writing on every pointer move would be wasteful; a few seconds do not matter here. */
const PRECISION_MS = 5_000;

export type IdleState = { state: "active" } | { state: "warning"; secondsLeft: number } | { state: "idle" };

export function idleState(lastAction: number, now: number): IdleState {
  const left = lastAction + IDLE_MS - now;
  if (left <= 0) return { state: "idle" };
  if (left <= WARNING_MS) return { state: "warning", secondsLeft: Math.ceil(left / 1000) };
  return { state: "active" };
}

export function readLastAction(): number | null {
  const at = Number(window.localStorage.getItem(KEY));
  // A date in the future (clock put back) would keep the session open.
  return at > 0 && at <= Date.now() ? at : null;
}

export function markAction() {
  const last = readLastAction();
  if (last === null || Date.now() - last > PRECISION_MS) window.localStorage.setItem(KEY, String(Date.now()));
}
