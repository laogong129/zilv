export const DEFAULT_DAY_BOUNDARY = "04:00";
export const DEFAULT_TIMEZONE = "Asia/Shanghai";
export const DEFAULT_DAILY_CAP = 10;
export const DEFAULT_TASK_CAP = 2;
export const DEFAULT_POINTS_PER_HIT = 1;
export const UNDO_WINDOW_DAYS = 7;
export const COOLING_HOURS = 24;
/** 定价健康度提示用的日均产出估算（每秒 5 分） */
export const DAILY_OUTPUT_ESTIMATE = 5;

export const TASK_TYPES = ["boolean", "count", "duration", "value"] as const;
export type TaskType = (typeof TASK_TYPES)[number];

/** earn = 加分习惯；deduct = 扣分习惯（吃外卖、熬夜等） */
export const TASK_DIRECTIONS = ["earn", "deduct"] as const;
export type TaskDirection = (typeof TASK_DIRECTIONS)[number];

export type TaskStatus = "active" | "inactive" | "archived";
export type CheckinStatus = "valid" | "revoked";
export type LedgerType =
  | "task_earn"
  | "task_penalty"
  | "checkin_reversal"
  | "redemption_spend"
  | "redemption_refund";
export type RewardStatus = "draft" | "listed" | "unlisted" | "archived";
export type OrderStatus = "cooling" | "completed" | "revoked";
