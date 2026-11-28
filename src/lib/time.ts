export const GAME_TIMEZONE = "Asia/Bangkok";

function bangkokParts(now: Date, options: Intl.DateTimeFormatOptions): Record<string, string> {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: GAME_TIMEZONE, ...options }).formatToParts(now);
  return Object.fromEntries(parts.map((p) => [p.type, p.value]));
}

/** Game date "YYYY-MM-DD" in Asia/Bangkok. */
export function bangkokDate(now: Date): string {
  const p = bangkokParts(now, { year: "numeric", month: "2-digit", day: "2-digit" });
  return `${p.year}-${p.month}-${p.day}`;
}

/** Game time "HH:MM:SS" (24h) in Asia/Bangkok. */
export function bangkokTime(now: Date): string {
  const p = bangkokParts(now, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  return `${p.hour}:${p.minute}:${p.second}`;
}

/** Add days to a "YYYY-MM-DD" string, independent of machine timezone. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
