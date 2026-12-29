import { formatInTimeZone } from "date-fns-tz";
import {
  DEFAULT_DAY_BOUNDARY,
  DEFAULT_TIMEZONE,
  UNDO_WINDOW_DAYS,
} from "./constants";

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function parseDayBoundary(dayBoundaryTime: string): {
  hours: number;
  minutes: number;
} {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(dayBoundaryTime);
  if (!match) {
    throw new Error(`Invalid day boundary time: ${dayBoundaryTime}`);
  }
  return { hours: Number(match[1]), minutes: Number(match[2]) };
}

export function assertValidTimezone(timezone: string): void {
  try {
    formatInTimeZone(new Date(0), timezone, "yyyy-MM-dd");
  } catch {
    throw new Error(`Invalid timezone: ${timezone}`);
  }
}

export function addCalendarDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d) + days * 86_400_000);
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

/**
 * 按日界划分业务日期：本地时间早于日界时归入前一个业务日。
 * 例：Asia/Shanghai 日界 04:00，本地 03:30 的打卡属于前一天。
 */
export function getBusinessDate(
  now: Date,
  timezone: string = DEFAULT_TIMEZONE,
  dayBoundaryTime: string = DEFAULT_DAY_BOUNDARY,
): string {
  parseDayBoundary(dayBoundaryTime);
  const localDate = formatInTimeZone(now, timezone, "yyyy-MM-dd");
  const localTime = formatInTimeZone(now, timezone, "HH:mm");
  return localTime < dayBoundaryTime ? addCalendarDays(localDate, -1) : localDate;
}

/** 两个业务日期相差的天数（to - from） */
export function diffBusinessDays(from: string, to: string): number {
  const fromMs = Date.parse(`${from}T00:00:00Z`);
  const toMs = Date.parse(`${to}T00:00:00Z`);
  if (Number.isNaN(fromMs) || Number.isNaN(toMs)) {
    throw new Error(`Invalid business date: ${from} / ${to}`);
  }
  return Math.round((toMs - fromMs) / 86_400_000);
}

/** 0 = 周日，1 = 周一 … 6 = 周六 */
export function getWeekday(businessDate: string): number {
  const [y, m, d] = businessDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function isUndoWithinWindow(
  checkinBusinessDate: string,
  currentBusinessDate: string,
  windowDays: number = UNDO_WINDOW_DAYS,
): boolean {
  const diff = diffBusinessDays(checkinBusinessDate, currentBusinessDate);
  return diff >= 0 && diff <= windowDays;
}

export function isTaskScheduledOn(
  task: { startDate: string; activeWeekdays: number[] },
  businessDate: string,
): boolean {
  if (businessDate < task.startDate) return false;
  return task.activeWeekdays.includes(getWeekday(businessDate));
}

export function previousBusinessDates(businessDate: string, days: number): string[] {
  return Array.from({ length: days }, (_, i) => addCalendarDays(businessDate, -(i + 1)));
}
