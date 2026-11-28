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
