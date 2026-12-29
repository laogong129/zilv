"use client";

import { useQuery } from "@tanstack/react-query";
import { addDays, addMonths, addYears, format, parseISO } from "date-fns";
import { ChevronLeft, ChevronRight, Repeat } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api";
import { cn } from "@/lib/utils";
import type {
  AchievementCellLevel,
  AchievementRange,
  AchievementsView,
} from "@/shared/types";

const RANGE_OPTIONS: { key: AchievementRange; label: string }[] = [
  { key: "week", label: "周" },
  { key: "month", label: "月" },
  { key: "year", label: "年" },
];

const CELL_CLASS: Record<AchievementCellLevel, string> = {
  off: "bg-slot-off",
  none: "bg-slot",
  partial: "bg-done-soft text-done-soft-ink",
  full: "bg-done text-done-ink",
  penalty: "bg-danger/60 text-white",
};

const LEVEL_TEXT: Record<AchievementCellLevel, string> = {
  off: "非计划日",
  none: "未完成",
  partial: "部分完成",
  full: "已达标",
  penalty: "发生扣分",
};

function periodText(data: AchievementsView): string {
  if (data.range === "week") {
    return `${format(parseISO(data.start), "M.d")} ~ ${format(parseISO(data.end), "M.d")}`;
  }
  if (data.range === "month") return format(parseISO(data.start), "yyyy 年 M 月");
  return format(parseISO(data.start), "yyyy 年");
}

function shiftAnchor(anchor: string, range: AchievementRange, step: 1 | -1): string {
  const base = parseISO(anchor);
  const next =
    range === "week"
      ? addDays(base, step * 7)
      : range === "month"
        ? addMonths(base, step)
        : addYears(base, step);
  return format(next, "yyyy-MM-dd");
}

export default function AchievementsPage() {
  const [range, setRange] = useState<AchievementRange>("week");
  const [anchor, setAnchor] = useState<string | null>(null);

  const { data: view, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["achievements", range, anchor ?? "today"],
    queryFn: () =>
      apiRequest<AchievementsView>(
        `/api/achievements?range=${range}${anchor ? `&anchor=${anchor}` : ""}`,
      ),
  });

  const canNext = view ? view.end < view.today : false;
  const isCurrent = view ? view.end >= view.today : true;

  return (
    <div className="animate-rise space-y-5">
      {/* 头部：大数字 + 贴纸语 + 兑换 + 吉祥物 */}
      <section className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[26px] font-bold leading-none tracking-tight text-ink">
            成就
          </h1>
          <p className="mt-3.5 text-[46px] font-bold leading-none tabular-nums text-ink">
            {view?.summary.stickerDays ?? 0}
          </p>
          <p className="mt-2 text-[11.5px] text-muted">
            获得自律贴纸 · 每全勤一天得一张
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1">
          <Link
            href="/shop"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card py-2 pl-2.5 pr-3.5 text-[11px] font-semibold text-ink2 shadow-sm transition-colors hover:border-accent/40 hover:text-accent"
          >
            <Repeat className="h-3.5 w-3.5 text-accent" strokeWidth={2.5} />
            兑换
          </Link>
          <Image
            src="/cat-mascot.png"
            alt="自律猫咪"
            width={96}
            height={96}
            priority
            className="h-[86px] w-[86px] object-contain"
          />
        </div>
      </section>

      {/* 期间 + 视图切换 */}
      <section className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-0.5 rounded-full border border-line bg-card px-1 py-1 shadow-sm">
          <button
            type="button"
            aria-label="上一期"
            onClick={() => view && setAnchor(shiftAnchor(view.anchor, range, -1))}
            disabled={!view || isFetching}
            className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-subtle hover:text-ink disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <Image
            src="/cat-face.png"
            alt=""
            width={40}
            height={40}
            className="h-[18px] w-[18px] shrink-0 rounded-full object-contain"
          />
          <span className="min-w-0 truncate px-1 text-[12.5px] font-semibold tabular-nums text-ink2">
            {view ? periodText(view) : "—"}
          </span>
          <button
            type="button"
            aria-label="下一期"
            onClick={() => view && setAnchor(shiftAnchor(view.anchor, range, 1))}
            disabled={!view || !canNext || isFetching}
            className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-subtle hover:text-ink disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          {!isCurrent && (
            <button
              type="button"
              onClick={() => setAnchor(null)}
              className="mr-0.5 ml-0.5 shrink-0 rounded-full bg-subtle px-2 py-0.5 text-[10px] font-semibold text-muted transition-colors hover:text-ink2"
            >
              今天
            </button>
          )}
        </div>

        <div className="flex shrink-0 gap-0.5 rounded-full bg-subtle p-1">
          {RANGE_OPTIONS.map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={range === option.key}
              onClick={() => {
                setRange(option.key);
                setAnchor(null);
              }}
              className={cn(
                "min-w-[38px] rounded-full py-1 text-xs font-semibold transition-colors",
                range === option.key
                  ? "bg-card text-ink shadow-sm"
                  : "text-muted hover:text-ink2",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </section>

      {/* 矩阵：平铺，无卡片外壳 */}
      {isLoading ? (
        <div className="space-y-2.5 pt-1">
          {[0, 1, 2, 3, 4].map((index) => (
            <div key={index} className="h-8 animate-pulse rounded-lg bg-subtle2" />
          ))}
        </div>
      ) : isError || !view ? (
        <div className="rounded-2xl bg-card p-6 text-center text-sm text-ink2">
          打卡表加载失败：{error instanceof Error ? error.message : "未知错误"}
          <div className="mt-4">
            <Button variant="outline" onClick={() => void refetch()}>
              重试
            </Button>
          </div>
        </div>
      ) : view.rows.length === 0 ? (
        <div className="rounded-2xl bg-card p-8 text-center">
          <p className="text-3xl">🌱</p>
          <p className="mt-2 text-sm text-ink2">还没有习惯，先去「设置」加一个吧。</p>
        </div>
      ) : (
        <section className={cn("transition-opacity", isFetching && "opacity-60")}>
          <div className="flex items-end gap-2 pb-1.5">
            <span className="w-[104px] shrink-0 text-[10px] text-muted2 sm:w-[170px]">
              名称
            </span>
            <div
              className="grid min-w-0 flex-1 gap-1"
              style={{
                gridTemplateColumns: `repeat(${view.columns.length}, minmax(0, 1fr))`,
              }}
            >
              {view.columns.map((column, index) => {
                const isToday = column.key === view.today;
                const showLabel =
                  view.range !== "month" || index === 0 || Number(column.label) % 5 === 0;
                return (
                  <div key={column.key} className="min-w-0 text-center">
                    <p
                      className={cn(
                        "text-[10px] font-medium leading-none",
                        isToday ? "text-accent" : "text-muted2",
                      )}
                    >
                      {showLabel ? column.label : "\u00A0"}
                    </p>
                    {view.range === "week" && (
                      <p
                        className={cn(
                          "mt-1 text-[9px] leading-none tabular-nums",
                          isToday ? "text-accent" : "text-muted2/60",
                        )}
                      >
                        {column.sub}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="divide-y divide-line/70 border-t border-line/70">
            {view.rows.map((row) => {
              const isDeduct = row.direction === "deduct";
              return (
                <div key={row.id} className="flex items-center gap-2 py-[7px]">
                  <div className="flex w-[104px] shrink-0 items-center gap-1.5 sm:w-[170px]">
                    <span aria-hidden className="shrink-0 text-[15px] leading-none">
                      {row.iconEmoji}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-semibold leading-tight text-ink">
                        {row.name}
                      </p>
                      <p
                        className={cn(
                          "mt-[3px] truncate text-[10px] leading-none tabular-nums",
                          isDeduct ? "text-danger" : "text-accent",
                        )}
                      >
                        {row.totalHits} 次
                        {row.periodGoal ? ` / 目标 ${row.periodGoal}` : ""}
                      </p>
                    </div>
                  </div>

                  <div
                    className="grid min-w-0 flex-1 gap-1"
                    style={{
                      gridTemplateColumns: `repeat(${view.columns.length}, minmax(0, 1fr))`,
                    }}
                  >
                    {row.cells.map((cell, index) => (
                      <div
                        key={`${row.id}-${view.columns[index].key}`}
                        title={`${row.name} · ${view.columns[index].key} · ${LEVEL_TEXT[cell.level]}${
                          cell.hits > 0 ? `（${cell.hits} 次）` : ""
                        }`}
                        className={cn(
                          "mx-auto grid w-full place-items-center text-[9px] font-bold leading-none tabular-nums",
                          view.range === "week"
                            ? "aspect-square max-w-[30px] rounded-[7px] text-[11px]"
                            : view.range === "month"
                              ? "h-[15px] rounded-[3px]"
                              : "h-[20px] max-w-[34px] rounded-[5px]",
                          CELL_CLASS[cell.level],
                        )}
                      >
                        {view.range === "week" && cell.hits > 0
                          ? cell.hits > 99
                            ? "99+"
                            : cell.hits
                          : null}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted2">
            <span className="flex items-center gap-1">
              <i aria-hidden className="h-2.5 w-2.5 rounded-[3px] bg-done" />
              达标
            </span>
            <span className="flex items-center gap-1">
              <i aria-hidden className="h-2.5 w-2.5 rounded-[3px] bg-done-soft" />
              部分
            </span>
            <span className="flex items-center gap-1">
              <i aria-hidden className="h-2.5 w-2.5 rounded-[3px] bg-slot" />
              未完成
            </span>
            <span className="flex items-center gap-1">
              <i aria-hidden className="h-2.5 w-2.5 rounded-[3px] bg-danger/60" />
              扣分
            </span>
            <span className="flex items-center gap-1">
              <i aria-hidden className="h-2.5 w-2.5 rounded-[3px] bg-slot-off" />
              非计划
            </span>
          </div>
          <p className="mt-1 text-[10px] text-muted2">
            本期全勤 {view.summary.perfectTasks}/{view.summary.totalTasks} 个习惯 · 连续{" "}
            {view.summary.streakDays} 天 ·{" "}
            {view.range === "year" ? "每格 = 一个月" : "每格 = 一天"}
          </p>
        </section>
      )}
    </div>
  );
}
