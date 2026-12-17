/**
 * "Recently consulted" list for AKIBA Express.
 * Stores client UUIDs and a timestamp only — no name, phone or balance —
 * so nothing sensitive is persisted in the browser.
 */
const KEY = "akiba.express.recent";
const LIMIT = 8;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface RecentEntry {
  id: string;
  at: number;
}

export function readRecent(): RecentEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((e): e is RecentEntry => !!e && typeof e.id === "string" && UUID.test(e.id) && typeof e.at === "number")
      .slice(0, LIMIT);
  } catch {
    return [];
  }
}

export function pushRecent(id: string): RecentEntry[] {
  if (typeof window === "undefined" || !UUID.test(id)) return [];
  const next = [{ id, at: Date.now() }, ...readRecent().filter((e) => e.id !== id)].slice(0, LIMIT);
  window.localStorage.setItem(KEY, JSON.stringify(next));
  emit();
  return next;
}

export function removeRecent(id: string): RecentEntry[] {
  if (typeof window === "undefined") return [];
  const next = readRecent().filter((e) => e.id !== id);
  window.localStorage.setItem(KEY, JSON.stringify(next));
  emit();
  return next;
}

export function clearRecent() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(KEY);
  emit();
}

/* ---------------------------------------------------------------- store */

const EVENT = "akiba:recent-clients";
let cacheRaw: string | null = null;
let cacheValue: RecentEntry[] = [];
const EMPTY: RecentEntry[] = [];

function emit() {
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeRecent(callback: () => void) {
  const onStorage = (e: StorageEvent) => e.key === KEY && callback();
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}

/** Stable snapshot for useSyncExternalStore. */
export function getRecentSnapshot(): RecentEntry[] {
  const raw = window.localStorage.getItem(KEY);
  if (raw !== cacheRaw) {
    cacheRaw = raw;
    cacheValue = readRecent();
  }
  return cacheValue;
}

export const getRecentServerSnapshot = () => EMPTY;
