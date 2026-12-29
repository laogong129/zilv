import type {
  BalanceState,
  LedgerType,
  OrderStatus,
  RewardStatus,
  TaskStatus,
  TaskType,
} from "@/domain";

/** 客户端与服务端共用的 API 返回结构 */

export interface SettingsView {
  userId: string;
  dayBoundaryTime: string;
  timezone: string;
  availablePoints: number;
  debtQuota: number;
  dailyCap: number;
  taskCap: number;
}

export interface TaskView {
  id: string;
  name: string;
  iconEmoji: string;
  iconBg: string;
  type: TaskType;
  direction: "earn" | "deduct";
  category: string | null;
  periodGoal: number | null;
  remindAt: string | null;
  intervalRemind: boolean;
  targetValue: number;
  unit: string;
  pointsPerHit: number;
  dailyCap: number;
  activeWeekdays: number[];
  startDate: string;
  status: TaskStatus;
  createdAt: string;
}

export interface CheckinView {
  id: string;
  taskId: string;
  businessDate: string;
  hitSeq: number;
  status: "valid" | "revoked";
  createdAt: string;
  revokedAt: string | null;
}

export interface CheckinResult {
  checkin: CheckinView;
  balance: BalanceState;
  businessDate: string;
  todayEarned: number;
  absorbedAmount: number;
  creditedAmount: number;
}

export interface UndoCheckinResult {
  checkin: CheckinView;
  balance: BalanceState;
}

export interface RewardView {
  id: string;
  name: string;
  description: string | null;
  image: string | null;
  price: number;
  daysHint: number;
}

export interface LedgerEntryView {
  id: string;
  occurredAt: string;
  businessDate: string;
  delta: number;
  type: LedgerType;
  sourceType: string;
  sourceId: string;
  absorbedAmount: number;
  creditedAmount: number;
  note: string | null;
}

export const RANGE_KEYS = ["today", "week", "month", "year", "all"] as const;
export type RangeKey = (typeof RANGE_KEYS)[number];

export interface TodayTaskView {
  id: string;
  name: string;
  iconEmoji: string;
  iconBg: string;
  type: TaskType;
  direction: "earn" | "deduct";
  category: string | null;
  periodGoal: number | null;
  remindAt: string | null;
  intervalRemind: boolean;
  targetValue: number;
  unit: string;
  pointsPerHit: number;
  dailyCap: number;
  validHitsToday: number;
  earnedToday: number;
  progressCurrent: number;
  progressTarget: number;
  canCheckin: boolean;
  blockReason: string | null;
  streak: number;
  lastCheckinAt: string | null;
  lastCheckinDate: string | null;
  periodHits: number;
  periodDays: number;
}

export interface RecentCheckinView {
  id: string;
  taskId: string;
  taskName: string;
  businessDate: string;
  status: "valid" | "revoked";
  createdAt: string;
  points: number;
  canUndo: boolean;
}

export interface CheckinRecordView {
  id: string;
  taskId: string;
  taskName: string;
  taskIconEmoji: string;
  taskIconBg: string;
  businessDate: string;
  status: "valid" | "revoked";
  createdAt: string;
  /** 带符号：加分习惯为正，扣分习惯为负 */
  points: number;
  canUndo: boolean;
}

export interface NearestRewardView {
  id: string;
  name: string;
  price: number;
  gap: number;
  affordable: boolean;
}

export interface TodayOverview {
  businessDate: string;
  weekday: number;
  timezone: string;
  dayBoundaryTime: string;
  balance: BalanceState;
  todayEarned: number;
  dailyCap: number;
  range: RangeKey;
  overall: { totalCheckins: number; streakDays: number };
  tasks: TodayTaskView[];
  recentCheckins: RecentCheckinView[];
  nearestReward: NearestRewardView | null;
}

export type AchievementRange = "week" | "month" | "year";

/** off = 非计划日 / none = 未完成 / partial = 部分完成 / full = 达标 / penalty = 扣分发生 */
export type AchievementCellLevel = "off" | "none" | "partial" | "full" | "penalty";

export interface AchievementColumn {
  key: string;
  label: string;
  sub: string | null;
}

export interface AchievementCell {
  level: AchievementCellLevel;
  hits: number;
}

export interface AchievementTaskRow {
  id: string;
  name: string;
  iconEmoji: string;
  iconBg: string;
  direction: "earn" | "deduct";
  unit: string;
  periodGoal: number | null;
  cells: AchievementCell[];
  totalHits: number;
  fulfilledDays: number;
  goalDays: number;
}

export interface AchievementsView {
  range: AchievementRange;
  anchor: string;
  start: string;
  end: string;
  today: string;
  columns: AchievementColumn[];
  rows: AchievementTaskRow[];
  summary: {
    totalCheckins: number;
    perfectTasks: number;
    totalTasks: number;
    streakDays: number;
    /** 累计全勤天数（当天所有计划内加分习惯都达标） */
    stickerDays: number;
  };
}

export type { BalanceState, LedgerType, OrderStatus, RewardStatus, TaskStatus, TaskType };
