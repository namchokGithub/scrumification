import type { Team } from "@/features/teams/queries";
import type { Actor } from "@/lib/permissions";

/** Players and mentors always see their own team; admins and product owners pick one via ?team=. */
const MAX_INT = 2147483647;

/** A team id from a query string: positive and within Postgres `integer`, otherwise null. */
export function parseTeamId(value: string | string[] | undefined): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d{1,10}$/.test(raw)) return null;
  const id = Number(raw);
  return id >= 1 && id <= MAX_INT ? id : null;
}

export function pickViewTeam(user: Actor, teams: Team[], teamParam: string | undefined): Team | null {
  if (user.role === "player" || user.role === "mentor") {
    return teams.find((t) => t.id === user.teamId) ?? null;
  }
  const requested = parseTeamId(teamParam);
  return teams.find((t) => t.id === requested) ?? teams[0] ?? null;
}
