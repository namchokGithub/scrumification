import { sql } from "drizzle-orm";
import { db } from "@/db/client";

export type TeamRanking = {
  teamId: number;
  name: string;
  color: string;
  imagePath: string;
  earned: string;
  rank: number;
};

/**
 * Teams with at least one active player, ranked by earned points (everything except purchases)
 * with RANK(), so tied teams share a rank. Written with explicit aliases to keep column binding obvious.
 */
export async function listTeamRanking(): Promise<TeamRanking[]> {
  const rows = await db.execute<{
    team_id: number;
    name: string;
    color: string;
    image_path: string;
    earned: string;
    rank: number;
  }>(sql`
    WITH scored AS (
      SELECT t.id AS team_id, t.name, t.color, t.image_path, t.display_order,
        COALESCE((
          SELECT SUM(p.amount) FROM point_transactions p
          WHERE p.team_id = t.id AND p.kind <> 'purchase'
        ), 0)::numeric(12,4) AS earned
      FROM teams t
      WHERE EXISTS (
        SELECT 1 FROM users u WHERE u.team_id = t.id AND u.role = 'player' AND u.is_active
      )
    )
    SELECT team_id, name, color, image_path, earned::text AS earned,
      RANK() OVER (ORDER BY earned DESC)::int AS rank
    FROM scored
    ORDER BY rank, display_order`);
  return rows.map((r) => ({
    teamId: Number(r.team_id),
    name: r.name,
    color: r.color,
    imagePath: r.image_path,
    earned: r.earned,
    rank: Number(r.rank),
  }));
}

export async function getTeamRank(teamId: number): Promise<{ rank: number; total: number } | null> {
  const ranking = await listTeamRanking();
  const row = ranking.find((r) => r.teamId === teamId);
  return row ? { rank: row.rank, total: ranking.length } : null;
}
