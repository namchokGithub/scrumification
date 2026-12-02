export type WindowState = "open" | "upcoming" | "closed";
type Timed = { startTime: string; endTime: string };

/** Where `time` (HH:MM:SS, Bangkok) falls against an activity's daily check-in window. */
export function windowState(a: Timed, time: string): WindowState {
  if (time < a.startTime) return "upcoming";
  if (time > a.endTime) return "closed";
  return "open";
}

const RANK: Record<WindowState, number> = { open: 0, upcoming: 1, closed: 2 };

/** Open activities first, then upcoming, then closed; stable, so start-time order is kept within each. */
export function orderByWindow<T extends Timed>(list: T[], time: string): (T & { state: WindowState })[] {
  return list
    .map((a) => ({ ...a, state: windowState(a, time) }))
    .sort((x, y) => RANK[x.state] - RANK[y.state] || x.startTime.localeCompare(y.startTime));
}
