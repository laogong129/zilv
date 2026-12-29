"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  endOfYear,
  format,
  getDay,
  isSameDay,
  parseISO,
  startOfMonth,
  startOfWeek,
  startOfYear,
} from "date-fns";
import { RotateCcw, X } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { RangeTabs } from "@/components/today/range-tabs";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { apiRequest } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type {
  CheckinRecordView,
  RangeKey,
  TodayOverview,
  UndoCheckinResult,
} from "@/shared/types";

interface Notice {
  kind: "success" | "error";
  text: string;
}

const WEEKDAY_HEADERS = ["一", "二", "三", "四", "五", "六", "日"];

function heatClass(count: number): string {
  if (count === 0) return "bg-subtle text-muted";
  if (count === 1) return "bg-accent/25 text-accent";
  if (count === 2) return "bg-accent/60 text-ink";
  return "bg-accent text-accent-ink";
}

/** 把筛选档位换算成业务日期闭区间；all 返回 null */
function resolveRangeDates(
  base: Date,
  range: RangeKey,
): { start: string; end: string } | null {
  const fmt = (date: Date) => format(date, "yyyy-MM-dd");
  switch (range) {
    case "today":
      return { start: fmt(base), end: fmt(base) };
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

/** 连续天数：今天有打卡则从今天算，否则从昨天算 */
function calcStreak(businessDate: string, dates: Set<string>): number {
  const shift = (dateStr: string, days: number) =>
    format(addDays(parseISO(dateStr), days), "yyyy-MM-dd");
  let cursor = dates.has(businessDate) ? businessDate : shift(businessDate, -1);
  let streak = 0;
  while (dates.has(cursor)) {
    streak += 1;
    cursor = shift(cursor, -1);
  }
  return streak;
}

export default function RecordsPage() {
  const queryClient = useQueryClient();
  const [range, setRange] = useState<RangeKey>("month");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pendingUndoId, setPendingUndoId] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["records"],
    queryFn: () => apiRequest<CheckinRecordView[]>("/api/records"),
  });
  const todayQuery = useQuery({
    queryKey: ["today"],
    queryFn: () => apiRequest<TodayOverview>("/api/today"),
  });

  const undoMutation = useMutation({
    mutationFn: (checkinId: string) =>
      apiRequest<UndoCheckinResult>(`/api/checkins/${checkinId}`, {
        method: "DELETE",
      }),
    onMutate: (checkinId) => setPendingUndoId(checkinId),
    onSuccess: (result) => {
      setNotice({
        kind: "success",
        text:
          result.balance.debt > 0
            ? `已撤销，当前可用 0 分、待归还 ${result.balance.debt} 分`
            : "已撤销，对应积分已扣回",
      });
      void queryClient.invalidateQueries({ queryKey: ["records"] });
      void queryClient.invalidateQueries({ queryKey: ["today"] });
    },
    onError: (mutationError) => {
      setNotice({
        kind: "error",
        text:
          mutationError instanceof Error ? mutationError.message : "撤销失败，请稍后再试",
      });
    },
    onSettled: () => setPendingUndoId(null),
  });

  const records = data ?? [];
  const businessDate = todayQuery.data?.businessDate;

  // 聚合当月有效打卡次数（用于热力图）
  const counts = new Map<string, number>();
  for (const record of records) {
    if (record.status === "valid") {
      counts.set(record.businessDate, (counts.get(record.businessDate) ?? 0) + 1);
    }
  }

  const monthDate = businessDate ? parseISO(businessDate) : null;
  const days = monthDate
    ? eachDayOfInterval({
        start: startOfMonth(monthDate),
        end: endOfMonth(monthDate),
      })
    : [];
  const leadingBlanks = days.length > 0 ? (getDay(days[0]) + 6) % 7 : 0; // 周一开始

  // 按筛选档位过滤记录列表
  const rangeDates = monthDate ? resolveRangeDates(monthDate, range) : null;
  const visibleRecords = rangeDates
    ? records.filter(
        (record) =>
          record.businessDate >= rangeDates.start &&
          record.businessDate <= rangeDates.end,
      )
    : records;

  const totalValid = records.filter((record) => record.status === "valid").length;
  const validDates = new Set(
    records
      .filter((record) => record.status === "valid")
      .map((record) => record.businessDate),
  );
  const overallStreak = businessDate ? calcStreak(businessDate, validDates) : 0;

  return (
    <div className="animate-rise space-y-4">
      <PageHeader
        title="打卡记录"
        subtitle={`共 ${totalValid} 次打卡 · 连续 ${overallStreak} 天`}
      />

      <RangeTabs value={range} onChange={setRange} />

      {notice && (
        <div
          role="status"
          className={cn(
            "animate-rise flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm",
            notice.kind === "success"
              ? "bg-accent-soft text-accent"
              : "bg-danger-soft text-danger",
          )}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            aria-label="关闭提示"
            className="shrink-0 rounded-md p-0.5 opacity-60 transition-opacity hover:opacity-100"
            onClick={() => setNotice(null)}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 月历热力图 */}
      {isLoading || !monthDate ? (
        <div className="h-64 animate-pulse rounded-2xl bg-subtle2" />
      ) : isError ? (
        <Card className="p-6 text-center text-sm text-ink2">
          记录加载失败：{error instanceof Error ? error.message : "未知错误"}
          <div className="mt-4">
            <Button variant="outline" onClick={() => void refetch()}>
              重试
            </Button>
          </div>
        </Card>
      ) : (
        <>
          <Card className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">
                {format(monthDate!, "yyyy 年 M 月")}
              </h2>
              <span className="text-xs text-muted2">颜色越深，当天打卡越多</span>
            </div>
            <div className="grid grid-cols-7 gap-1.5 text-center">
              {WEEKDAY_HEADERS.map((label) => (
                <div key={label} className="text-xs text-muted2">
                  {label}
                </div>
              ))}
              {Array.from({ length: leadingBlanks }).map((_, index) => (
                <div key={`blank-${index}`} />
              ))}
              {days.map((day) => {
                const key = format(day, "yyyy-MM-dd");
                const count = counts.get(key) ?? 0;
                const isToday = businessDate ? isSameDay(parseISO(businessDate), day) : false;
                return (
                  <div
                    key={key}
                    title={`${key} · ${count} 次打卡`}
                    className={cn(
                      "flex aspect-square items-center justify-center rounded-lg text-sm font-medium tabular-nums",
                      heatClass(count),
                      isToday && "ring-2 ring-accent ring-offset-1",
                    )}
                  >
                    {format(day, "d")}
                  </div>
                );
              })}
            </div>
          </Card>

          {/* 记录列表 */}
          {visibleRecords.length === 0 ? (
            <Card className="p-8 text-center">
              <p className="text-3xl">🌱</p>
              <p className="mt-2 text-sm text-ink2">
                {records.length === 0
                  ? "还没有打卡记录，去今日页迈出第一步吧。"
                  : "这个时间段还没有打卡记录。"}
              </p>
            </Card>
          ) : (
            <Card className="divide-y divide-line overflow-hidden py-1">
              {visibleRecords.map((item) => {
                const undoing = undoMutation.isPending && pendingUndoId === item.id;
                const revoked = item.status === "revoked";
                return (
                  <div key={item.id} className="flex items-center gap-3 px-4 py-3">
                    <div
                      aria-hidden
                      className={cn(
                        "grid h-9 w-9 shrink-0 place-items-center rounded-full text-lg leading-none",
                        revoked && "opacity-50",
                      )}
                      style={{ backgroundColor: item.taskIconBg }}
                    >
                      {item.taskIconEmoji}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "truncate text-sm font-medium",
                          revoked ? "text-muted2" : "text-ink",
                        )}
                      >
                        {item.taskName}
                      </p>
                      <p className="mt-0.5 text-xs text-muted2 tabular-nums">
                        {item.businessDate} · {formatDateTime(item.createdAt)}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 text-xs tabular-nums",
                        revoked
                          ? "text-muted2 line-through"
                          : item.points < 0
                            ? "text-danger"
                            : "text-accent",
                      )}
                    >
                      {revoked
                        ? "已撤销"
                        : `${item.points > 0 ? "+" : ""}${item.points} 分`}
                    </span>
                    {item.canUndo && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 shrink-0 px-2 text-muted hover:text-danger"
                        disabled={undoing}
                        onClick={() => undoMutation.mutate(item.id)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        {undoing ? "撤销中" : "撤销"}
                      </Button>
                    )}
                  </div>
                );
              })}
            </Card>
          )}
        </>
      )}
    </div>
  );
}
