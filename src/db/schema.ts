import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  time,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const userRole = pgEnum("user_role", [
  "player",
  "mentor",
  "product_owner",
  "scrum_master",
  "administrator",
]);

export type Role = (typeof userRole.enumValues)[number];

export const teams = pgTable(
  "teams",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: text().notNull().unique(),
    displayOrder: integer("display_order").notNull().unique(),
    color: text().notNull(),
    imagePath: text("image_path").notNull(),
    pointBalance: numeric("point_balance", { precision: 12, scale: 4 })
      .notNull()
      .default("0"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [check("teams_point_balance_nonneg", sql`${t.pointBalance} >= 0`)],
);

export const users = pgTable(
  "users",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: text().notNull(),
    username: text().notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    role: userRole().notNull(),
    teamId: integer("team_id").references(() => teams.id, {
      onDelete: "restrict",
    }),
    position: text(),
    isActive: boolean("is_active").notNull().default(true),
    isProtected: boolean("is_protected").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("users_team_id_idx").on(t.teamId),
    check(
      "users_role_team",
      sql`(${t.role} = 'mentor' AND ${t.teamId} IS NOT NULL) OR ${t.role} = 'player' OR (${t.role} IN ('product_owner','scrum_master','administrator') AND ${t.teamId} IS NULL)`,
    ),
  ],
);

export const activities = pgTable(
  "activities",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: text().notNull(),
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),
    startTime: time("start_time").notNull(),
    endTime: time("end_time").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "activities_range",
      sql`${t.startDate} <= ${t.endDate} AND ${t.startTime} < ${t.endTime}`,
    ),
  ],
);

export const checkIns = pgTable(
  "check_ins",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    activityId: integer("activity_id")
      .notNull()
      .references(() => activities.id, { onDelete: "restrict" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    checkinDate: date("checkin_date", { mode: "string" }).notNull(),
    checkedInAt: timestamp("checked_in_at", { withTimezone: true }).notNull(),
    checkedInBy: integer("checked_in_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    cancelledBy: integer("cancelled_by").references(() => users.id, {
      onDelete: "restrict",
    }),
  },
  (t) => [
    uniqueIndex("check_ins_one_active")
      .on(t.activityId, t.userId, t.checkinDate)
      .where(sql`${t.cancelledAt} IS NULL`),
    index("check_ins_activity_date_idx").on(t.activityId, t.checkinDate),
  ],
);

export const achievementKind = pgEnum("achievement_kind", ["activity", "special"]);

export const pointKind = pgEnum("point_kind", [
  "checkin",
  "checkin_reversal",
  "special_award",
  "special_award_reversal",
  "purchase",
]);

export const achievements = pgTable(
  "achievements",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: text().notNull(),
    detail: text(),
    points: integer().notNull(),
    kind: achievementKind().notNull(),
    activityId: integer("activity_id").references(() => activities.id, {
      onDelete: "restrict",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check("achievements_points_positive", sql`${t.points} > 0`),
    check(
      "achievements_kind_activity",
      sql`(${t.kind} = 'activity') = (${t.activityId} IS NOT NULL)`,
    ),
    index("achievements_activity_id_idx").on(t.activityId),
  ],
);

export const specialAwards = pgTable(
  "special_awards",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    teamId: integer("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "restrict" }),
    achievementId: integer("achievement_id")
      .notNull()
      .references(() => achievements.id, { onDelete: "restrict" }),
    awardedBy: integer("awarded_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    awardedAt: timestamp("awarded_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    revokedBy: integer("revoked_by").references(() => users.id, {
      onDelete: "restrict",
    }),
  },
  (t) => [index("special_awards_team_id_idx").on(t.teamId)],
);

export const pointTransactions = pgTable(
  "point_transactions",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    teamId: integer("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "restrict" }),
    kind: pointKind().notNull(),
    amount: numeric({ precision: 12, scale: 4 }).notNull(),
    achievementId: integer("achievement_id").references(() => achievements.id, {
      onDelete: "restrict",
    }),
    checkInId: integer("check_in_id").references(() => checkIns.id, {
      onDelete: "restrict",
    }),
    specialAwardId: integer("special_award_id").references(() => specialAwards.id, {
      onDelete: "restrict",
    }),
    createdBy: integer("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // Slice 4 adds purchase_id and tightens the 'purchase' branch.
    check(
      "point_transactions_refs",
      sql`(${t.kind} IN ('checkin','checkin_reversal') AND ${t.checkInId} IS NOT NULL AND ${t.achievementId} IS NOT NULL AND ${t.specialAwardId} IS NULL) OR (${t.kind} IN ('special_award','special_award_reversal') AND ${t.specialAwardId} IS NOT NULL AND ${t.achievementId} IS NOT NULL AND ${t.checkInId} IS NULL) OR ${t.kind} = 'purchase'`,
    ),
    check(
      "point_transactions_sign",
      sql`(${t.kind} IN ('checkin','special_award') AND ${t.amount} > 0) OR (${t.kind} IN ('checkin_reversal','special_award_reversal','purchase') AND ${t.amount} < 0)`,
    ),
    index("point_transactions_team_kind_idx").on(t.teamId, t.kind),
    index("point_transactions_check_in_id_idx").on(t.checkInId),
    index("point_transactions_special_award_id_idx").on(t.specialAwardId),
  ],
);
