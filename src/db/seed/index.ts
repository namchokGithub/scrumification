import type { Db, Tx } from "@/db/client";
import { truncateAll } from "@/db/reset";
import { achievements, activities, individualAwards, shopItems, teams, users, works } from "@/db/schema";
import { toggleCheckIn } from "@/features/activities/checkin";
import { grantIndividualAward } from "@/features/individual-awards/service";
import { setLeaderboardVisible } from "@/features/settings/service";
import { buyItem, decideItemUse, requestItemUse } from "@/features/shop/service";
import { ITEM_IMAGE } from "@/features/shop/schema";
import { awardSpecial } from "@/features/special-awards/service";
import { addDays, bangkokDate } from "@/lib/time";
import { hashPassword } from "@/lib/password";
import {
  DEMO_ACCOUNTS,
  DEMO_ACHIEVEMENTS,
  DEMO_ACTIVITIES,
  DEMO_AWARDED_TEAMS,
  DEMO_INDIVIDUAL_AWARDS,
  DEMO_SHOP_ITEMS,
  DEMO_WORKS,
  DEMO_PASSWORD,
  FIRST_NAMES,
  LAST_NAMES,
  TEAM_COLORS,
} from "./data";
import { TEAM_IMAGES } from "@/features/teams/identity";

/** Seeds an empty database. Later slices add their data here. */
export async function seedDemo(
  db: Db | Tx,
  opts: { now?: Date } = {},
): Promise<void> {
  const now = opts.now ?? new Date();
  const today = bangkokDate(now);
  const yesterday = addDays(today, -1);
  const passwordHash = await hashPassword(DEMO_PASSWORD);

  const insertedTeams = await db
    .insert(teams)
    .values(
      TEAM_COLORS.map((color, n) => ({
        name: `มกุล ${n}`,
        displayOrder: n,
        color,
        imagePath: TEAM_IMAGES[n],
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
  const insertedUsers = await db
    .insert(users)
    .values(rows)
    .returning({ id: users.id, username: users.username, role: users.role });

  const insertedActivities = await db
    .insert(activities)
    .values(
      DEMO_ACTIVITIES.map((a) => ({
        ...a,
        startDate: yesterday,
        endDate: addDays(today, 8),
      })),
    )
    .returning({ id: activities.id, name: activities.name });

  // Achievements first, so the history below earns points through the ledger.
  const activityIdByName = new Map(insertedActivities.map((a) => [a.name, a.id]));
  const insertedAchievements = await db
    .insert(achievements)
    .values(
      DEMO_ACHIEVEMENTS.map((a) => ({
        name: a.name,
        detail: a.detail,
        points: a.points,
        kind: a.kind,
        activityId: a.activity === null ? null : activityIdByName.get(a.activity)!,
      })),
    )
    .returning({ id: achievements.id, name: achievements.name });

  // Yesterday's registration check-ins go through toggleCheckIn so the
  // later points ledger stays consistent with them.
  const registration = insertedActivities.find((a) => a.name === DEMO_ACTIVITIES[0].name)!;
  const admin = insertedUsers.find((u) => u.username === "demo-scrummaster")!;
  const adminActor = { id: admin.id, role: admin.role, teamId: null };
  const byUsername = new Map(insertedUsers.map((u) => [u.username, u.id]));
  for (let n = 0; n < TEAM_COLORS.length / 2; n++) {
    for (let i = 1; i <= 3; i++) {
      await toggleCheckIn(
        adminActor,
        { activityId: registration.id, userId: byUsername.get(`p${n}-${i}`)!, date: yesterday, intent: "check_in" },
        { db, now },
      );
    }
  }

  const presentation = insertedAchievements.find((a) => a.name === "ทีมนำเสนอยอดเยี่ยม")!;
  for (const order of DEMO_AWARDED_TEAMS) {
    await awardSpecial(
      adminActor,
      { teamId: teamIdByOrder.get(order)!, achievementId: presentation.id },
      { db, now },
    );
  }

  const insertedItems = await db
    .insert(shopItems)
    .values(DEMO_SHOP_ITEMS.map((item) => ({ ...item, imagePath: ITEM_IMAGE[item.type] })))
    .returning({ id: shopItems.id, name: shopItems.name });
  const itemId = (name: string) => insertedItems.find((i) => i.name === name)!.id;
  const team0 = teamIdByOrder.get(0)!;
  const team2 = teamIdByOrder.get(2)!;
  // Team 0: one approved (not yet seen) and one pending request; team 2: one pending.
  await buyItem(adminActor, { teamId: team0, shopItemId: itemId("บัตรผ่านด่วน"), quantity: 2 }, { db, now });
  const approved = await requestItemUse(adminActor, { teamId: team0, shopItemId: itemId("บัตรผ่านด่วน") }, { db, now });
  await requestItemUse(adminActor, { teamId: team0, shopItemId: itemId("บัตรผ่านด่วน") }, { db, now });
  await decideItemUse(adminActor, approved.id, { decision: "approved" }, { db, now });
  await buyItem(adminActor, { teamId: team2, shopItemId: itemId("คำใบ้พิเศษ"), quantity: 1 }, { db, now });
  await requestItemUse(adminActor, { teamId: team2, shopItemId: itemId("คำใบ้พิเศษ") }, { db, now });

  await setLeaderboardVisible(adminActor, true, { db });
  for (const award of DEMO_INDIVIDUAL_AWARDS) {
    const [row] = await db
      .insert(individualAwards)
      .values({ name: award.name, detail: award.detail })
      .returning({ id: individualAwards.id });
    for (const username of award.winners) {
      await grantIndividualAward(adminActor, { individualAwardId: row.id, userId: byUsername.get(username)! }, { db, now });
    }
  }

  await db.insert(works).values(DEMO_WORKS.map((name) => ({ name })));
}

export async function resetDemo(
  db: Db,
  env: Readonly<Record<string, string | undefined>>,
  opts: { now?: Date } = {},
): Promise<void> {
  if (env.DEMO_RESET !== "true") {
    throw new Error("Refusing to reset: set DEMO_RESET=true");
  }
  await db.transaction(async (tx) => {
    await truncateAll(tx);
    await seedDemo(tx, opts);
  });
}
