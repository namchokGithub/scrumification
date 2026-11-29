import type { Team } from "@/features/teams/queries";
import type { Actor } from "@/lib/permissions";

/** Players and mentors always see their own team; admins and product owners pick one via ?team=. */
export function pickViewTeam(user: Actor, teams: Team[], teamParam: string | undefined): Team | null {
  if (user.role === "player" || user.role === "mentor") {
    return teams.find((t) => t.id === user.teamId) ?? null;
  }
  const requested = teamParam && /^\d+$/.test(teamParam) ? Number(teamParam) : null;
  return teams.find((t) => t.id === requested) ?? teams[0] ?? null;
}
