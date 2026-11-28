import type { Db, Tx } from "@/db/client";
import { truncateAll } from "@/db/reset";
import { teams, users } from "@/db/schema";
import { hashPassword } from "@/lib/password";
import {
  DEMO_ACCOUNTS,
  DEMO_PASSWORD,
  FIRST_NAMES,
  LAST_NAMES,
  TEAM_COLORS,
} from "./data";

/** Seeds an empty database. Later slices add their data here. */
export async function seedDemo(db: Db | Tx): Promise<void> {
  const passwordHash = await hashPassword(DEMO_PASSWORD);

  const insertedTeams = await db
    .insert(teams)
    .values(
      TEAM_COLORS.map((color, n) => ({
        name: `มกุล ${n}`,
        displayOrder: n,
        color,
        imagePath: `/images/teams/cluster${n}.png`,
      })),
    )
    .returning({ id: teams.id, displayOrder: teams.displayOrder });
  const teamIdByOrder = new Map(insertedTeams.map((t) => [t.displayOrder, t.id]));

  const rows: (typeof users.$inferInsert)[] = [];
  for (let n = 0; n < TEAM_COLORS.length; n++) {
    const teamId = teamIdByOrder.get(n)!;
    const playerCount = 4 + (n % 3);
    for (let i = 1; i <= playerCount; i++) {
      rows.push({
        name: `${FIRST_NAMES[(n * 7 + i) % FIRST_NAMES.length]} ${LAST_NAMES[(n * 3 + i * 5) % LAST_NAMES.length]}`,
        username: `p${n}-${i}`,
        passwordHash,
        role: "player",
        teamId,
        position: i === 1 ? "ประธานมกุล" : null,
      });
    }
    rows.push({
      name: `พี่เลี้ยงมกุล ${n}`,
      username: `mentor${n}`,
      passwordHash,
      role: "mentor",
      teamId,
    });
  }
  for (const a of DEMO_ACCOUNTS) {
    rows.push({
      name: a.name,
      username: a.username,
      passwordHash,
      role: a.role,
      teamId: a.teamDisplayOrder === null ? null : teamIdByOrder.get(a.teamDisplayOrder)!,
      position: a.position,
      isProtected: true,
    });
  }
  await db.insert(users).values(rows);
}

export async function resetDemo(
  db: Db,
  env: Readonly<Record<string, string | undefined>>,
): Promise<void> {
  if (env.DEMO_RESET !== "true") {
    throw new Error("Refusing to reset: set DEMO_RESET=true");
  }
  await db.transaction(async (tx) => {
    await truncateAll(tx);
    await seedDemo(tx);
  });
}
