import {
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  endOfYear,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
  startOfYear,
} from "date-fns";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import { addCalendarDays, getBusinessDate, getWeekday, isTaskScheduledOn } from "@/domain";
import { getDb } from "@/server/db";
import { checkins, tasks } from "@/server/db/schema";
import { getSettings } from "./settings";

export const ACHIEVEMENT_RANGES = ["week", "month", "year"] as const;
export type AchievementRange = (typeof ACHIEVEMENT_RANGES)[number];

/** off = 非计划日 / none = 计划日未完成 / partial = 部分完成 / full = 达标 / penalty = 扣分发生 */
export type AchievementCellLevel = "off" | "none" | "partial" | "full" | "penalty";

export interface AchievementColumn {
  key: string;
  label: string;
  /** 周视图下的日期数字 */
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
  /** 区间内有效打卡次数 */
  totalHits: number;
  /** 区间内达标天数 */
  fulfilledDays: number;
  /** 区间内应完成天数（截至今天、且在该习惯计划内） */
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

const WEEKDAY_CHARS = ["日", "一", "二", "三", "四", "五", "六"];

function resolveBounds(anchor: string, range: AchievementRange) {
  const base = parseISO(anchor);
  const fmt = (date: Date) => format(date, "yyyy-MM-dd");
  switch (range) {
    case "month":
      return { start: fmt(startOfMonth(base)), end: fmt(endOfMonth(base)) };
    case "year":
      return { start: fmt(startOfYear(base)), end: fmt(endOfYear(base)) };
    default:
      return {
        start: fmt(startOfWeek(base, { weekStartsOn: 1 })),
        end: fmt(endOfWeek(base, { weekStartsOn: 1 })),
      };
  }
}

function calcStreak(today: string, dates: Set<string>): number {
  let cursor = dates.has(today) ? today : addCalendarDays(today, -1);
  let streak = 0;
  while (dates.has(cursor)) {
    streak += 1;
    cursor = addCalendarDays(cursor, -1);
  }
  return streak;
}

/** 成就页读模型：习惯 × 日期矩阵，一次请求返回区间内每日完成情况 */
export async function getAchievements(
  userId: string,
  range: AchievementRange,
  anchorInput?: string | null,
): Promise<AchievementsView> {
  const db = await getDb();
  const settings = await getSettings(userId);
  const today = getBusinessDate(new Date(), settings.timezone, settings.dayBoundaryTime);

  const anchor =
    anchorInput && /^\d{4}-\d{2}-\d{2}$/.test(anchorInput) && anchorInput <= today
      ? anchorInput
      : today;

  const bounds = resolveBounds(anchor, range);
  const lastDate = bounds.end > today ? today : bounds.end;

  const activeTasks = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.userId, userId), eq(tasks.status, "active")))
    .orderBy(asc(tasks.createdAt));

  const hitRows = await db
    .select({ taskId: checkins.taskId, businessDate: checkins.businessDate })
    .from(checkins)
    .where(
      and(
        eq(checkins.userId, userId),
        eq(checkins.status, "valid"),
        gte(checkins.businessDate, bounds.start),
        lte(checkins.businessDate, bounds.end),
      ),
    );

  const hitsByTaskDate = new Map<string, Map<string, number>>();
  for (const row of hitRows) {
    const byDate = hitsByTaskDate.get(row.taskId) ?? new Map<string, number>();
    byDate.set(row.businessDate, (byDate.get(row.businessDate) ?? 0) + 1);
    hitsByTaskDate.set(row.taskId, byDate);
  }

  const dayKeys =
    range === "year"
      ? []
      : eachDayOfInterval({ start: parseISO(bounds.start), end: parseISO(bounds.end) }).map(
          (day) => format(day, "yyyy-MM-dd"),
        );

  const year = parseISO(bounds.start).getFullYear();
  const columns: AchievementColumn[] =
    range === "year"
      ? Array.from({ length: 12 }, (_, index) => ({
          key: `${year}-${String(index + 1).padStart(2, "0")}`,
          label: `${index + 1}月`,
          sub: null,
        }))
      : dayKeys.map((key) => ({
          key,
          label: range === "week" ? WEEKDAY_CHARS[getWeekday(key)] : String(Number(key.slice(8))),
          sub: range === "week" ? String(Number(key.slice(8))) : null,
        }));

  const taskRows: AchievementTaskRow[] = activeTasks.map((task) => {
    const byDate = hitsByTaskDate.get(task.id) ?? new Map<string, number>();
    const scheduledOn = (date: string) =>
      isTaskScheduledOn(
        { startDate: task.startDate, activeWeekdays: task.activeWeekdays },
        date,
      );
    const isFulfilled = (hits: number) =>
      task.direction === "deduct" ? hits > 0 : hits >= task.dailyCap;

    const cells: AchievementCell[] = [];
    let totalHits = 0;
    let fulfilledDays = 0;
    let goalDays = 0;

    if (range === "year") {
      for (const column of columns) {
        const monthStart = `${column.key}-01`;
        const monthEnd = format(endOfMonth(parseISO(monthStart)), "yyyy-MM-dd");
        const monthLast = monthEnd > lastDate ? lastDate : monthEnd;

        let hits = 0;
        for (const [date, count] of byDate) {
          if (date >= monthStart && date <= monthEnd) hits += count;
        }
        totalHits += hits;

        if (monthStart > monthLast) {
          cells.push({ level: "off", hits: 0 });
          continue;
        }

        let scheduled = 0;
        let fulfilled = 0;
        let cursor = monthStart;
        while (cursor <= monthLast) {
          if (scheduledOn(cursor)) {
            scheduled += 1;
            if (isFulfilled(byDate.get(cursor) ?? 0)) fulfilled += 1;
          }
          cursor = addCalendarDays(cursor, 1);
        }
        goalDays += scheduled;
        fulfilledDays += fulfilled;

        if (scheduled === 0) {
          cells.push({ level: "off", hits });
        } else if (task.direction === "deduct") {
          cells.push({ level: fulfilled > 0 ? "penalty" : "none", hits });
        } else {
          const ratio = fulfilled / scheduled;
          cells.push({
            level: ratio >= 0.8 ? "full" : ratio > 0 ? "partial" : "none",
            hits,
          });
        }
      }
    } else {
      for (const date of dayKeys) {
        const hits = byDate.get(date) ?? 0;
        totalHits += hits;
        if (date > lastDate || !scheduledOn(date)) {
          cells.push({ level: "off", hits });
          continue;
        }
        goalDays += 1;
        if (isFulfilled(hits)) {
          fulfilledDays += 1;
          cells.push({ level: task.direction === "deduct" ? "penalty" : "full", hits });
        } else {
          cells.push({ level: hits > 0 ? "partial" : "none", hits });
        }
      }
    }

    return {
      id: task.id,
      name: task.name,
      iconEmoji: task.iconEmoji,
      iconBg: task.iconBg,
      direction: task.direction,
      unit: task.unit,
      periodGoal: task.periodGoal,
      cells,
      totalHits,
      fulfilledDays,
      goalDays,
    };
  });

  const allHitRows = await db
    .select({ taskId: checkins.taskId, businessDate: checkins.businessDate })
    .from(checkins)
    .where(and(eq(checkins.userId, userId), eq(checkins.status, "valid")));
  const allDates = new Set(allHitRows.map((row) => row.businessDate));
  const earnTasks = taskRows.filter((task) => task.direction === "earn");

  // 贴纸：截至今天，当天所有计划内的加分习惯都达标的「全勤日」累计数
  const earnActive = activeTasks.filter((task) => task.direction === "earn");
  const hitsByTaskAll = new Map<string, Map<string, number>>();
  for (const row of allHitRows) {
    const byDate = hitsByTaskAll.get(row.taskId) ?? new Map<string, number>();
    byDate.set(row.businessDate, (byDate.get(row.businessDate) ?? 0) + 1);
    hitsByTaskAll.set(row.taskId, byDate);
  }

  let stickerDays = 0;
  if (earnActive.length > 0) {
    const earliest = earnActive.reduce(
      (min, task) => (task.startDate < min ? task.startDate : min),
      today,
    );
    let cursor = earliest;
    while (cursor <= today) {
      const scheduled = earnActive.filter((task) =>
        isTaskScheduledOn(
          { startDate: task.startDate, activeWeekdays: task.activeWeekdays },
          cursor,
        ),
      );
      if (
        scheduled.length > 0 &&
        scheduled.every(
          (task) => (hitsByTaskAll.get(task.id)?.get(cursor) ?? 0) >= task.dailyCap,
        )
      ) {
        stickerDays += 1;
      }
      cursor = addCalendarDays(cursor, 1);
    }
  }

  return {
    range,
    anchor,
    start: bounds.start,
    end: bounds.end,
    today,
    columns,
    rows: taskRows,
    summary: {
      totalCheckins: taskRows.reduce((sum, task) => sum + task.totalHits, 0),
      perfectTasks: earnTasks.filter(
        (task) => task.goalDays > 0 && task.fulfilledDays >= task.goalDays,
      ).length,
      totalTasks: earnTasks.length,
      streakDays: calcStreak(today, allDates),
      stickerDays,
    },
  };
}
