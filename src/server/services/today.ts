import {
  addDays,
  endOfMonth,
  endOfWeek,
  endOfYear,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
  startOfYear,
} from "date-fns";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import {
  getBusinessDate,
  getWeekday,
  isTaskScheduledOn,
  isUndoWithinWindow,
  previousBusinessDates,
  UNDO_WINDOW_DAYS,
  type BalanceState,
} from "@/domain";
import { getDb } from "@/server/db";
import { checkins, pointLedger, rewards, tasks } from "@/server/db/schema";
import { getSettings } from "./settings";

export const RANGE_KEYS = ["today", "week", "month", "year", "all"] as const;
export type RangeKey = (typeof RANGE_KEYS)[number];

export interface TodayTaskView {
  id: string;
  name: string;
  iconEmoji: string;
  iconBg: string;
  type: "boolean" | "count" | "duration" | "value";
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
  /** 连续打卡天数（今天未打不算断，从昨天起算） */
  streak: number;
  /** 最近一次有效打卡时间（ISO），用于卡片第三行展示 */
  lastCheckinAt: string | null;
  /** 最近一次有效打卡的业务日期，用于"今天/昨天"文案 */
  lastCheckinDate: string | null;
  /** 当前筛选范围内有效打卡次数 */
  periodHits: number;
  /** 当前筛选范围内有打卡的天数 */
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
  /** 全站累计：总打卡次数与连续打卡天数（任一天有打卡即算） */
  overall: { totalCheckins: number; streakDays: number };
  tasks: TodayTaskView[];
  recentCheckins: RecentCheckinView[];
  nearestReward: NearestRewardView | null;
}

function shiftBusinessDate(dateStr: string, days: number): string {
  return format(addDays(parseISO(dateStr), days), "yyyy-MM-dd");
}

/** 计算连续天数：今天有打卡则从今天起算，否则从昨天起算 */
function calculateStreak(businessDate: string, checked: Set<string>): number {
  let cursor = checked.has(businessDate)
    ? businessDate
    : shiftBusinessDate(businessDate, -1);
  let streak = 0;
  while (checked.has(cursor)) {
    streak += 1;
    cursor = shiftBusinessDate(cursor, -1);
  }
  return streak;
}

/** 把筛选档位换算成业务日期闭区间；all 返回 null 表示不限 */
function resolveRange(
  businessDate: string,
  range: RangeKey,
): { start: string; end: string } | null {
  const base = parseISO(businessDate);
  const fmt = (date: Date) => format(date, "yyyy-MM-dd");
  switch (range) {
    case "today":
      return { start: businessDate, end: businessDate };
    case "week":
      return {
        start: fmt(startOfWeek(base, { weekStartsOn: 1 })),
        end: fmt(endOfWeek(base, { weekStartsOn: 1 })),
      };
    case "month":
      return { start: fmt(startOfMonth(base)), end: fmt(endOfMonth(base)) };
    case "year":
      return { start: fmt(startOfYear(base)), end: fmt(endOfYear(base)) };
    default:
      return null;
  }
}

/** 今日页聚合读模型：一次请求返回任务进度、双数值余额、最近奖励差额与可撤销记录 */
export async function getTodayOverview(
  userId: string,
  range: RangeKey = "today",
): Promise<TodayOverview> {
  const db = await getDb();
  const settings = await getSettings(userId);
  const now = new Date();
  const businessDate = getBusinessDate(
    now,
    settings.timezone,
    settings.dayBoundaryTime,
  );

  const activeTasks = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.userId, userId), eq(tasks.status, "active")))
    .orderBy(asc(tasks.createdAt));

  const validRows = await db
    .select({
      taskId: checkins.taskId,
      businessDate: checkins.businessDate,
      createdAt: checkins.createdAt,
    })
    .from(checkins)
    .where(and(eq(checkins.userId, userId), eq(checkins.status, "valid")))
    .orderBy(desc(checkins.createdAt));

  /** taskId → 日期 → 当日有效次数 */
  const hitsByTaskDate = new Map<string, Map<string, number>>();
  const checkedDatesByTask = new Map<string, Set<string>>();
  const lastCheckinByTask = new Map<string, { date: string; at: Date }>();
  const allCheckedDates = new Set<string>();

  for (const row of validRows) {
    const byDate = hitsByTaskDate.get(row.taskId) ?? new Map<string, number>();
    byDate.set(row.businessDate, (byDate.get(row.businessDate) ?? 0) + 1);
    hitsByTaskDate.set(row.taskId, byDate);

    const dates = checkedDatesByTask.get(row.taskId) ?? new Set<string>();
    dates.add(row.businessDate);
    checkedDatesByTask.set(row.taskId, dates);

    // validRows 已按时间倒序，首次出现的即最近一次
    if (!lastCheckinByTask.has(row.taskId)) {
      lastCheckinByTask.set(row.taskId, {
        date: row.businessDate,
        at: row.createdAt,
      });
    }
    allCheckedDates.add(row.businessDate);
  }

  const rangeBounds = resolveRange(businessDate, range);

  const todayValidCheckins = await db
    .select({ taskId: checkins.taskId, value: checkins.value })
    .from(checkins)
    .where(
      and(
        eq(checkins.userId, userId),
        eq(checkins.businessDate, businessDate),
        eq(checkins.status, "valid"),
      ),
    );

  const hitsByTask = new Map<string, number>();
  const valueByTask = new Map<string, number>();
  for (const row of todayValidCheckins) {
    hitsByTask.set(row.taskId, (hitsByTask.get(row.taskId) ?? 0) + 1);
    if (row.value != null) {
      valueByTask.set(row.taskId, (valueByTask.get(row.taskId) ?? 0) + row.value);
    }
  }

  // 日上限按 I7 统计当日 task_earn 总额（撤销不返还配额）；页面展示今日净得分
  const todayLedgerRows = await db
    .select({ delta: pointLedger.delta, type: pointLedger.type })
    .from(pointLedger)
    .where(
      and(
        eq(pointLedger.userId, userId),
        eq(pointLedger.businessDate, businessDate),
        inArray(pointLedger.type, ["task_earn", "task_penalty", "checkin_reversal"]),
      ),
    );
  const accountEarnedToday = todayLedgerRows
    .filter((row) => row.type === "task_earn")
    .reduce((sum, row) => sum + row.delta, 0);
  const todayNetEarned = todayLedgerRows.reduce((sum, row) => sum + row.delta, 0);
  const remainingAccount = settings.dailyCap - accountEarnedToday;

  const scheduledTasks = activeTasks.filter((task) =>
    isTaskScheduledOn(
      { startDate: task.startDate, activeWeekdays: task.activeWeekdays },
      businessDate,
    ),
  );

  const todayTasks: TodayTaskView[] = scheduledTasks.map((task) => {
    const validHits = hitsByTask.get(task.id) ?? 0;
    const valueSum = valueByTask.get(task.id) ?? 0;
    const progressTarget = task.type === "boolean" ? 1 : task.targetValue;

    let progressCurrent: number;
    if (task.type === "boolean") {
      progressCurrent = validHits > 0 ? 1 : 0;
    } else if (task.type === "count") {
      progressCurrent = Math.min(validHits, progressTarget);
    } else {
      // duration / value：累计记录的数值
      progressCurrent = Math.min(valueSum, progressTarget);
    }

    let canCheckin = true;
    let blockReason: string | null = null;
    if (task.type === "boolean" && validHits >= 1) {
      canCheckin = false;
      blockReason = "今天已完成";
    } else if (validHits >= task.dailyCap) {
      canCheckin = false;
      blockReason = "已达今日上限";
    } else if (task.direction === "earn" && remainingAccount < task.pointsPerHit) {
      canCheckin = false;
      blockReason = "今日账户上限已到";
    }

    const byDate = hitsByTaskDate.get(task.id);
    let periodHits = 0;
    let periodDays = 0;
    if (byDate) {
      for (const [date, count] of byDate) {
        if (rangeBounds && (date < rangeBounds.start || date > rangeBounds.end)) {
          continue;
        }
        periodHits += count;
        periodDays += 1;
      }
    }

    return {
      id: task.id,
      name: task.name,
      iconEmoji: task.iconEmoji,
      iconBg: task.iconBg,
      type: task.type,
      direction: task.direction,
      category: task.category,
      periodGoal: task.periodGoal,
      remindAt: task.remindAt,
      intervalRemind: task.intervalRemind,
      targetValue: task.targetValue,
      unit: task.unit,
      pointsPerHit: task.pointsPerHit,
      dailyCap: task.dailyCap,
      validHitsToday: validHits,
      earnedToday:
        task.direction === "deduct"
          ? -(validHits * task.pointsPerHit)
          : validHits * task.pointsPerHit,
      progressCurrent,
      progressTarget,
      canCheckin,
      blockReason,
      streak: calculateStreak(
        businessDate,
        checkedDatesByTask.get(task.id) ?? new Set(),
      ),
      lastCheckinAt: lastCheckinByTask.get(task.id)?.at.toISOString() ?? null,
      lastCheckinDate: lastCheckinByTask.get(task.id)?.date ?? null,
      periodHits,
      periodDays,
    };
  });

  const windowDates = [...previousBusinessDates(businessDate, UNDO_WINDOW_DAYS), businessDate];
  const recentRows = await db
    .select({
      id: checkins.id,
      taskId: checkins.taskId,
      taskName: tasks.name,
      businessDate: checkins.businessDate,
      status: checkins.status,
      createdAt: checkins.createdAt,
      pointsPerHit: tasks.pointsPerHit,
    })
    .from(checkins)
    .innerJoin(tasks, eq(checkins.taskId, tasks.id))
    .where(
      and(eq(checkins.userId, userId), inArray(checkins.businessDate, windowDates)),
    )
    .orderBy(desc(checkins.createdAt))
    .limit(30);

  const recentCheckins: RecentCheckinView[] = recentRows.map((row) => ({
    id: row.id,
    taskId: row.taskId,
    taskName: row.taskName,
    businessDate: row.businessDate,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    points: row.pointsPerHit,
    canUndo:
      row.status === "valid" &&
      isUndoWithinWindow(row.businessDate, businessDate, UNDO_WINDOW_DAYS),
  }));

  const listedRewards = await db
    .select()
    .from(rewards)
    .where(and(eq(rewards.userId, userId), eq(rewards.status, "listed")))
    .orderBy(asc(rewards.price));

  const nextUnaffordable = listedRewards.find(
    (reward) => reward.price > settings.availablePoints,
  );
  const nearestRow = nextUnaffordable ?? listedRewards[0] ?? null;
  const nearestReward: NearestRewardView | null = nearestRow
    ? {
        id: nearestRow.id,
        name: nearestRow.name,
        price: nearestRow.price,
        gap: Math.max(0, nearestRow.price - settings.availablePoints),
        affordable:
          settings.availablePoints >= nearestRow.price && settings.debtQuota === 0,
      }
    : null;

  return {
    businessDate,
    weekday: getWeekday(businessDate),
    timezone: settings.timezone,
    dayBoundaryTime: settings.dayBoundaryTime,
    balance: {
      available: settings.availablePoints,
      debt: settings.debtQuota,
    },
    todayEarned: todayNetEarned,
    dailyCap: settings.dailyCap,
    range,
    overall: {
      totalCheckins: validRows.length,
      streakDays: calculateStreak(businessDate, allCheckedDates),
    },
    tasks: todayTasks,
    recentCheckins,
    nearestReward,
  };
}
