import { describe, expect, it } from "vitest";
import {
  addCalendarDays,
  diffBusinessDays,
  getBusinessDate,
  getWeekday,
  isTaskScheduledOn,
  isUndoWithinWindow,
  parseDayBoundary,
} from "./business-date";

describe("日界与业务日期", () => {
  it("上海时区 04:00 之前归入前一个业务日", () => {
    // 2026-12-25 19:30 UTC = 2026-12-26 03:30 Asia/Shanghai
    const now = new Date("2026-12-25T19:30:00Z");
    expect(getBusinessDate(now)).toBe("2026-12-25");
  });

  it("到达日界 04:00 后进入新业务日", () => {
    // 2026-12-25 20:00 UTC = 2026-12-26 04:00 Asia/Shanghai
    expect(getBusinessDate(new Date("2026-12-25T20:00:00Z"))).toBe("2026-12-26");
  });

  it("日界前最后一分钟仍属前一日", () => {
    // 2026-12-25 19:59 UTC = 2026-12-26 03:59 Asia/Shanghai
    expect(getBusinessDate(new Date("2026-12-25T19:59:00Z"))).toBe("2026-12-25");
  });

  it("支持自定义日界", () => {
    const now = new Date("2026-12-25T16:30:00Z"); // 上海 00:30
    expect(getBusinessDate(now, "Asia/Shanghai", "04:00")).toBe("2026-12-25");
    expect(getBusinessDate(now, "Asia/Shanghai", "00:00")).toBe("2026-12-26");
  });

  it("拒绝非法日界格式", () => {
    expect(() => parseDayBoundary("4:00")).toThrow();
    expect(() => parseDayBoundary("25:00")).toThrow();
    expect(() => parseDayBoundary("04:60")).toThrow();
  });
});

describe("日期工具", () => {
  it("跨月加减日期", () => {
    expect(addCalendarDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addCalendarDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("业务日期差值与星期", () => {
    expect(diffBusinessDays("2026-12-20", "2026-12-27")).toBe(7);
    expect(getWeekday("2026-12-27")).toBe(0); // 周日
    expect(getWeekday("2026-12-28")).toBe(1); // 周一
  });

  it("7 天撤销窗口边界", () => {
    expect(isUndoWithinWindow("2026-12-20", "2026-12-27")).toBe(true);
    expect(isUndoWithinWindow("2026-12-19", "2026-12-27")).toBe(false);
    expect(isUndoWithinWindow("2026-12-28", "2026-12-27")).toBe(false);
  });

  it("任务生效日与星期排期", () => {
    const task = { startDate: "2026-12-28", activeWeekdays: [1, 3, 5] };
    expect(isTaskScheduledOn(task, "2026-12-27")).toBe(false); // 开始日前
    expect(isTaskScheduledOn(task, "2026-12-28")).toBe(true); // 周一
    expect(isTaskScheduledOn(task, "2026-12-29")).toBe(false); // 周二
  });
});
