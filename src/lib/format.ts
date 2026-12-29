export const WEEKDAY_LABELS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

/** 用于选周的展示顺序：周一 → 周日 */
export const WEEKDAY_OPTIONS: { value: number; label: string }[] = [
  { value: 1, label: "周一" },
  { value: 2, label: "周二" },
  { value: 3, label: "周三" },
  { value: 4, label: "周四" },
  { value: 5, label: "周五" },
  { value: 6, label: "周六" },
  { value: 0, label: "周日" },
];

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${month}-${day} ${hours}:${minutes}`;
}

export function formatMonthDay(businessDate: string): string {
  const [, month, day] = businessDate.split("-");
  return `${Number(month)} 月 ${Number(day)} 日`;
}

export function weekdayLabel(weekday: number): string {
  return WEEKDAY_LABELS[weekday] ?? "";
}

export function formatWeekdays(days: number[]): string {
  if (days.length === 7) return "每天";
  const sorted = [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  return sorted.map((d) => WEEKDAY_LABELS[d]).join("、");
}

/** 卡片第三行：今天 11:29 / 昨天 14:22 / 12 月 18 日 */
export function relativeDayLabel(
  checkinDate: string | null,
  atIso: string | null,
  businessDate: string,
): string {
  if (!checkinDate) return "还没打卡";
  if (checkinDate === businessDate) {
    if (!atIso) return "今天";
    const date = new Date(atIso);
    return `今天 ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  }
  const [y, m, d] = checkinDate.split("-").map(Number);
  const [by, bm, bd] = businessDate.split("-").map(Number);
  const diffDays = Math.round(
    (Date.UTC(by, bm - 1, bd) - Date.UTC(y, m - 1, d)) / 86400000,
  );
  if (diffDays === 1) return "昨天";
  if (diffDays > 1 && diffDays < 7) return `${diffDays} 天前`;
  return `${m} 月 ${d} 日`;
}
