import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const taskTypeEnum = pgEnum("task_type", [
  "boolean",
  "count",
  "duration",
  "value",
]);
export const taskDirectionEnum = pgEnum("task_direction", ["earn", "deduct"]);
export const taskStatusEnum = pgEnum("task_status", ["active", "inactive", "archived"]);
export const checkinStatusEnum = pgEnum("checkin_status", ["valid", "revoked"]);
export const ledgerTypeEnum = pgEnum("ledger_type", [
  "task_earn",
  "task_penalty",
  "checkin_reversal",
  "redemption_spend",
  "redemption_refund",
]);
export const rewardStatusEnum = pgEnum("reward_status", [
  "draft",
  "listed",
  "unlisted",
  "archived",
]);
export const orderStatusEnum = pgEnum("order_status", [
  "cooling",
  "completed",
  "revoked",
]);

export const userSettings = pgTable(
  "user_settings",
  {
    userId: uuid("user_id").primaryKey(),
    dayBoundaryTime: text("day_boundary_time").notNull().default("04:00"),
    timezone: text("timezone").notNull().default("Asia/Shanghai"),
    availablePoints: integer("available_points").notNull().default(0),
    debtQuota: integer("debt_quota").notNull().default(0),
    dailyCap: integer("daily_cap").notNull().default(10),
    taskCap: integer("task_cap").notNull().default(2),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("user_settings_debt_nonneg", sql`${t.debtQuota} >= 0`),
    check("user_settings_daily_cap_positive", sql`${t.dailyCap} >= 1`),
    check("user_settings_task_cap_positive", sql`${t.taskCap} >= 1`),
  ],
);

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    name: text("name").notNull(),
    iconEmoji: text("icon_emoji").notNull().default("🌱"),
    iconBg: text("icon_bg").notNull().default("#E9F9EF"),
    type: taskTypeEnum("type").notNull(),
    direction: taskDirectionEnum("direction").notNull().default("earn"),
    category: text("category"),
    periodGoal: integer("period_goal"),
    remindAt: text("remind_at"),
    intervalRemind: boolean("interval_remind").notNull().default(false),
    targetValue: integer("target_value").notNull().default(1),
    unit: text("unit").notNull().default("次"),
    pointsPerHit: integer("points_per_hit").notNull().default(1),
    dailyCap: integer("daily_cap").notNull().default(2),
    activeWeekdays: integer("active_weekdays").array().notNull(),
    startDate: text("start_date").notNull(),
    status: taskStatusEnum("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("tasks_user_status_idx").on(t.userId, t.status),
    check("tasks_points_positive", sql`${t.pointsPerHit} >= 1`),
    check("tasks_daily_cap_positive", sql`${t.dailyCap} >= 1`),
    check("tasks_target_positive", sql`${t.targetValue} >= 1`),
  ],
);

export const checkins = pgTable(
  "checkins",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => tasks.id),
    businessDate: text("business_date").notNull(),
    hitSeq: integer("hit_seq").notNull(),
    /** 时长/数值型任务本次记录的数值（分钟/个/页等）；次数型为 null */
    value: integer("value"),
    status: checkinStatusEnum("status").notNull().default("valid"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("checkins_unique_hit").on(t.userId, t.taskId, t.businessDate, t.hitSeq),
    index("checkins_user_date_idx").on(t.userId, t.businessDate),
  ],
);

export const pointLedger = pgTable(
  "point_ledger",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
    businessDate: text("business_date").notNull(),
    delta: integer("delta").notNull(),
    type: ledgerTypeEnum("type").notNull(),
    sourceType: text("source_type").notNull(),
    sourceId: uuid("source_id").notNull(),
    absorbedAmount: integer("absorbed_amount").notNull().default(0),
    creditedAmount: integer("credited_amount").notNull().default(0),
    note: text("note"),
  },
  (t) => [
    index("point_ledger_user_date_idx").on(t.userId, t.businessDate),
    index("point_ledger_user_occurred_idx").on(t.userId, t.occurredAt),
    check("point_ledger_delta_nonzero", sql`${t.delta} <> 0`),
    check(
      "point_ledger_split_consistent",
      sql`(${t.delta} > 0 AND ${t.absorbedAmount} + ${t.creditedAmount} = ${t.delta}) OR (${t.delta} < 0 AND ${t.absorbedAmount} = 0 AND ${t.creditedAmount} = 0)`,
    ),
  ],
);

export const rewards = pgTable(
  "rewards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    name: text("name").notNull(),
    image: text("image"),
    description: text("description"),
    price: integer("price").notNull(),
    status: rewardStatusEnum("status").notNull().default("draft"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("rewards_user_status_idx").on(t.userId, t.status),
    check("rewards_price_positive", sql`${t.price} >= 1`),
  ],
);

export const redemptionOrders = pgTable(
  "redemption_orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    rewardId: uuid("reward_id")
      .notNull()
      .references(() => rewards.id),
    snapshotName: text("snapshot_name").notNull(),
    snapshotPrice: integer("snapshot_price").notNull(),
    snapshotImage: text("snapshot_image"),
    coolingExpiresAt: timestamp("cooling_expires_at", { withTimezone: true }).notNull(),
    status: orderStatusEnum("status").notNull().default("cooling"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [
    index("redemption_orders_user_status_idx").on(t.userId, t.status, t.coolingExpiresAt),
    check("redemption_orders_price_positive", sql`${t.snapshotPrice} >= 1`),
  ],
);

export const idempotencyKeys = pgTable("idempotency_keys", {
  key: text("key").primaryKey(),
  userId: uuid("user_id").notNull(),
  endpoint: text("endpoint").notNull(),
  responseSnapshot: jsonb("response_snapshot"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
