/** Only internal dashboard addresses are followed after login (no open redirect). */
export function safeNext(next: string | null): string {
  if (!next || !/^\/dashboard(?=[/?#]|$)/.test(next) || next.includes("\\")) return "/dashboard";
  return next;
}
