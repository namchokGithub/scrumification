import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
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
    purchaseId: integer("purchase_id").references(() => purchases.id, {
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
    check(
      "point_transactions_refs",
      sql`(${t.kind} IN ('checkin','checkin_reversal') AND ${t.checkInId} IS NOT NULL AND ${t.achievementId} IS NOT NULL AND ${t.specialAwardId} IS NULL AND ${t.purchaseId} IS NULL) OR (${t.kind} IN ('special_award','special_award_reversal') AND ${t.specialAwardId} IS NOT NULL AND ${t.achievementId} IS NOT NULL AND ${t.checkInId} IS NULL AND ${t.purchaseId} IS NULL) OR (${t.kind} = 'purchase' AND ${t.purchaseId} IS NOT NULL AND ${t.achievementId} IS NULL AND ${t.checkInId} IS NULL AND ${t.specialAwardId} IS NULL)`,
    ),
    check(
      "point_transactions_sign",
      sql`(${t.kind} IN ('checkin','special_award') AND ${t.amount} > 0) OR (${t.kind} IN ('checkin_reversal','special_award_reversal','purchase') AND ${t.amount} < 0)`,
    ),
    index("point_transactions_team_kind_idx").on(t.teamId, t.kind),
    index("point_transactions_check_in_id_idx").on(t.checkInId),
    index("point_transactions_special_award_id_idx").on(t.specialAwardId),
    index("point_transactions_purchase_id_idx").on(t.purchaseId),
  ],
);

export const shopItemType = pgEnum("shop_item_type", ["common", "daily", "special"]);

export const requestStatus = pgEnum("request_status", ["requested", "approved", "rejected"]);

export const shopItems = pgTable(
  "shop_items",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: text().notNull(),
    description: text(),
    type: shopItemType().notNull(),
    price: integer().notNull(),
    imagePath: text("image_path").notNull(),
    stock: integer(),
    dailyLimit: integer("daily_limit"),
    saleStartTime: time("sale_start_time"),
    saleEndTime: time("sale_end_time"),
    saleStartDate: date("sale_start_date", { mode: "string" }),
    saleEndDate: date("sale_end_date", { mode: "string" }),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check("shop_items_price_positive", sql`${t.price} > 0`),
    check("shop_items_stock_nonneg", sql`${t.stock} IS NULL OR ${t.stock} >= 0`),
    check(
      "shop_items_type_fields",
      sql`(${t.type} = 'common' AND ${t.stock} IS NULL AND ${t.dailyLimit} IS NULL AND ${t.saleStartTime} IS NULL AND ${t.saleEndTime} IS NULL AND ${t.saleStartDate} IS NULL AND ${t.saleEndDate} IS NULL) OR (${t.type} = 'daily' AND ${t.stock} IS NULL AND ${t.dailyLimit} > 0 AND ${t.saleStartTime} IS NOT NULL AND ${t.saleEndTime} IS NOT NULL AND ${t.saleStartTime} < ${t.saleEndTime} AND (${t.saleStartDate} IS NULL OR ${t.saleEndDate} IS NULL OR ${t.saleStartDate} <= ${t.saleEndDate})) OR (${t.type} = 'special' AND ${t.stock} IS NOT NULL AND ${t.dailyLimit} IS NULL AND ${t.saleStartTime} IS NULL AND ${t.saleEndTime} IS NULL AND ${t.saleStartDate} IS NULL AND ${t.saleEndDate} IS NULL)`,
    ),
  ],
);

export const purchases = pgTable(
  "purchases",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    teamId: integer("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "restrict" }),
    shopItemId: integer("shop_item_id")
      .notNull()
      .references(() => shopItems.id, { onDelete: "restrict" }),
    quantity: integer().notNull(),
    unitPrice: integer("unit_price").notNull(),
    boughtBy: integer("bought_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    boughtAt: timestamp("bought_at", { withTimezone: true }).notNull(),
    saleDate: date("sale_date", { mode: "string" }).notNull(),
  },
  (t) => [
    check("purchases_quantity_positive", sql`${t.quantity} > 0`),
    index("purchases_item_sale_date_idx").on(t.shopItemId, t.saleDate),
    index("purchases_team_item_idx").on(t.teamId, t.shopItemId),
  ],
);

export const itemUseRequests = pgTable(
  "item_use_requests",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    teamId: integer("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "restrict" }),
    shopItemId: integer("shop_item_id")
      .notNull()
      .references(() => shopItems.id, { onDelete: "restrict" }),
    status: requestStatus().notNull().default("requested"),
    requestedBy: integer("requested_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    requestedAt: timestamp("requested_at", { withTimezone: true }).notNull(),
    decidedBy: integer("decided_by").references(() => users.id, { onDelete: "restrict" }),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    rejectReason: text("reject_reason"),
    seenAt: timestamp("seen_at", { withTimezone: true }),
  },
  (t) => [
    check(
      "item_use_requests_decision",
      sql`(${t.status} = 'requested' AND ${t.decidedBy} IS NULL AND ${t.decidedAt} IS NULL) OR (${t.status} <> 'requested' AND ${t.decidedBy} IS NOT NULL AND ${t.decidedAt} IS NOT NULL)`,
    ),
    index("item_use_requests_status_idx").on(t.status, t.requestedAt),
    index("item_use_requests_team_item_idx").on(t.teamId, t.shopItemId),
  ],
);

export const individualAwards = pgTable(
  "individual_awards",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: text().notNull(),
    detail: text(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("individual_awards_name_unique").on(t.name)],
);

export const userIndividualAwards = pgTable(
  "user_individual_awards",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    individualAwardId: integer("individual_award_id")
      .notNull()
      .references(() => individualAwards.id, { onDelete: "restrict" }),
    awardedBy: integer("awarded_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    awardedAt: timestamp("awarded_at", { withTimezone: true }).notNull(),
  },
  (t) => [uniqueIndex("user_individual_awards_unique").on(t.userId, t.individualAwardId)],
);

export const appSettings = pgTable("app_settings", {
  key: text().primaryKey(),
  value: jsonb().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const works = pgTable(
  "works",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: text().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("works_name_not_blank", sql`length(trim(${t.name})) > 0`)],
);
