"use client";

import { Check } from "lucide-react";
import { relativeDayLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { RangeKey, TodayTaskView } from "@/shared/types";

interface HabitCellProps {
  task: TodayTaskView;
  businessDate: string;
  range: RangeKey;
  pending: boolean;
  /** 刚打卡成功的任务，用于播放 +N 反馈 */
  flash: { id: number; points: number } | null;
  onCheckin: (task: TodayTaskView) => void;
}

/**
 * 单个习惯格：圆形图标即打卡按钮（点击直接打卡）。
 * 计数任务在圆内右下角显示 1/2；非「今天」档位显示区间完成次数。
 */
export function HabitCell({
  task,
  businessDate,
  range,
  pending,
  flash,
  onCheckin,
}: HabitCellProps) {
  const isToday = range === "today";
  const isDeduct = task.direction === "deduct";
  const done =
    !isDeduct && task.progressTarget > 0 && task.progressCurrent >= task.progressTarget;

  // 今天：显示当日进度（次数/时长/数值）；其它档位：显示区间内完成天数
  const showProgress = isToday && task.type !== "boolean" && !done;
  const badgeText = showProgress
    ? `${task.progressCurrent}/${task.progressTarget}`
    : null;

  const doneInRange = isDeduct ? false : isToday ? done : task.periodDays > 0;
  const disabled = isToday && !task.canCheckin;

  const footer = isToday
    ? relativeDayLabel(task.lastCheckinDate, task.lastCheckinAt, businessDate)
    : `完成 ${task.periodDays} 天 · ${task.periodHits} 次`;

  return (
    <div className="flex min-w-0 flex-col items-center">
      <button
        type="button"
        onClick={() => onCheckin(task)}
        disabled={disabled || pending}
        aria-label={
          disabled
            ? `${task.name}：${task.blockReason ?? "今天已完成"}`
            : isDeduct
              ? `记录「${task.name}」一次，扣 ${task.pointsPerHit} 分`
              : `为「${task.name}」打卡，可得 ${task.pointsPerHit} 分`
        }
        title={disabled ? (task.blockReason ?? "今天已完成") : undefined}
        className={cn(
          "group relative w-full max-w-[104px] rounded-full transition-transform",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2",
          !disabled && "active:scale-95 hover:brightness-[.97]",
          pending && "opacity-70",
        )}
        style={{
          aspectRatio: "1 / 1",
          backgroundColor: task.iconBg,
          containerType: "inline-size",
        }}
      >
        <span
          aria-hidden
          className={cn(
            "absolute inset-0 grid select-none place-items-center text-[48cqw] leading-none",
            flash ? "animate-pop" : "",
          )}
        >
          {task.iconEmoji}
        </span>

        {doneInRange && (
          <span className="absolute right-0 top-0 z-10 flex h-[21px] w-[21px] items-center justify-center rounded-full border-[2.5px] border-card bg-accent">
            <Check className="h-3 w-3 text-white" strokeWidth={3} />
            <span className="sr-only">已完成</span>
          </span>
        )}

        {badgeText && (
          <span className="absolute bottom-1.5 right-1.5 z-10 rounded-full bg-card/85 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-ink2 shadow-sm">
            {badgeText}
          </span>
        )}

        {flash && (
          <span
            key={flash.id}
            className={cn(
              "animate-float-up pointer-events-none absolute -right-1 bottom-2 z-20 rounded-full px-2 py-0.5 text-[11px] font-bold shadow-lg",
              flash.points < 0
                ? "bg-danger text-white"
                : "bg-accent text-accent-ink",
            )}
          >
            {flash.points > 0 ? "+" : ""}
            {flash.points}
          </span>
        )}
      </button>

      <p
        className={cn(
          "mt-2 w-full truncate text-center text-sm font-semibold leading-tight",
          doneInRange ? "text-muted" : "text-ink",
        )}
      >
        {task.name}
      </p>
      <p
        className={cn(
          "mt-0.5 flex items-center gap-1 text-[13px] font-semibold",
          isDeduct ? "text-danger" : "text-accent",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "block h-1 w-1 rounded-full",
            isDeduct ? "bg-danger" : "bg-accent",
          )}
        />
        {isDeduct ? "-" : "+"}
        {task.pointsPerHit}
      </p>
      <p className="mt-0.5 w-full truncate text-center text-[11px] text-muted2 tabular-nums">
        {footer}
      </p>
    </div>
  );
}
