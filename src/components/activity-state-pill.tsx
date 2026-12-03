import type { WindowState } from "@/features/activities/window";

/** Check-in window state of an activity right now: open, opens at HH:MM, or closed. */
export function ActivityStatePill({ state, start }: { state: WindowState; start: string }) {
  if (state === "open") {
    return <span className="rounded-full bg-highlight/15 px-2 py-0.5 text-xs font-medium text-highlight">เปิดอยู่</span>;
  }
  if (state === "upcoming") {
    return <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">เปิด {start.slice(0, 5)}</span>;
  }
  return <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">ปิดแล้ว</span>;
}
