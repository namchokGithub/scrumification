import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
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
