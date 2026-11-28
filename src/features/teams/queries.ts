import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { teams, users } from "@/db/schema";

const teamColumns = {
  id: teams.id,
  name: teams.name,
  displayOrder: teams.displayOrder,
  color: teams.color,
  imagePath: teams.imagePath,
};

export type Team = { id: number; name: string; displayOrder: number; color: string; imagePath: string };
export type Member = { id: number; name: string; position: string | null };

export async function listTeams(): Promise<Team[]> {
  return db.select(teamColumns).from(teams).orderBy(asc(teams.displayOrder));
}

export async function getTeamWithMembers(
  id: number,
): Promise<{ team: Team; mentors: Member[]; players: Member[] } | null> {
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) return null;
  const [team] = await db.select(teamColumns).from(teams).where(eq(teams.id, id));
  if (!team) return null;
  const members = (role: "mentor" | "player") =>
    db
      .select({ id: users.id, name: users.name, position: users.position })
      .from(users)
      .where(and(eq(users.teamId, id), eq(users.role, role), eq(users.isActive, true)))
      .orderBy(sql`${users.position} is null`, asc(users.username));
  const [mentors, players] = await Promise.all([members("mentor"), members("player")]);
  return { team, mentors, players };
}
