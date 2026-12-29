"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Plus, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { RangeTabs } from "@/components/today/range-tabs";
import { HabitCell } from "@/components/today/habit-cell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { apiRequest } from "@/lib/api";
import { formatMonthDay, weekdayLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import type {
  CheckinResult,
  RangeKey,
  TodayOverview,
  TodayTaskView,
} from "@/shared/types";

interface Notice {
  kind: "success" | "error";
  text: string;
}

const RANGE_LABELS: Record<RangeKey, string> = {
  today: "今天",
  week: "本周",
  month: "本月",
  year: "本年",
  all: "全部时间",
};

export default function TodayPage() {
  const queryClient = useQueryClient();
  const [range, setRange] = useState<RangeKey>("today");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pendingTaskId, setPendingTaskId] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ taskId: string; id: number; points: number } | null>(
    null,
  );
  const [valueTask, setValueTask] = useState<TodayTaskView | null>(null);
  const [valueInput, setValueInput] = useState("");

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["today", range],
    queryFn: () => apiRequest<TodayOverview>(`/api/today?range=${range}`),
  });

  function showNotice(kind: Notice["kind"], text: string) {
    setNotice({ kind, text });
    window.setTimeout(() => {
      setNotice((current) => (current && current.text === text ? null : current));
    }, 4200);
  }

  const checkinMutation = useMutation({
    mutationFn: ({ taskId, value }: { taskId: string; value?: number }) =>
      apiRequest<CheckinResult>("/api/checkins", {
        method: "POST",
        body: value === undefined ? { taskId } : { taskId, value },
      }),
    onMutate: ({ taskId }) => setPendingTaskId(taskId),
    onSuccess: (result, { taskId }) => {
      const task = data?.tasks.find((item) => item.id === taskId);
      const points =
        (task?.pointsPerHit ?? 1) * (task?.direction === "deduct" ? -1 : 1);
      setFlash({ taskId, id: Date.now(), points });
      window.setTimeout(() => setFlash(null), 1000);
      if (result.absorbedAmount > 0) {
        showNotice("success", `+${points} 分，其中 ${result.absorbedAmount} 分已冲抵待归还`);
      }
      void queryClient.invalidateQueries({ queryKey: ["today"] });
      void queryClient.invalidateQueries({ queryKey: ["records"] });
    },
    onError: (mutationError) => {
      showNotice(
        "error",
        mutationError instanceof Error ? mutationError.message : "打卡失败，请稍后再试",
      );
    },
    onSettled: () => setPendingTaskId(null),
  });

  if (isLoading) return <TodaySkeleton />;

  if (isError || !data) {
    return (
      <Card className="p-6 text-center">
        <p className="text-sm text-ink2">
          加载失败：{error instanceof Error ? error.message : "未知错误"}
        </p>
        <Button className="mt-4" variant="outline" onClick={() => void refetch()}>
          重试
        </Button>
      </Card>
    );
  }

  const nearest = data.nearestReward;
  const percent =
    nearest && nearest.price > 0
      ? Math.min(100, Math.round((data.balance.available / nearest.price) * 100))
      : 0;
  const isToday = range === "today";

  return (
    <div className="animate-rise space-y-4">
      <PageHeader
        title={`${formatMonthDay(data.businessDate)} ${weekdayLabel(data.weekday)}`}
        subtitle={
          isToday
            ? `共 ${data.overall.totalCheckins} 次打卡 · 连续 ${data.overall.streakDays} 天`
            : `${RANGE_LABELS[range]}完成情况 · 点击圆点仍按今天打卡`
        }
        aside={
          <Link
            href="/settings"
            aria-label="新建习惯"
            className="mb-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-accent/50 hover:text-accent"
          >
            <Plus className="h-4 w-4" />
          </Link>
        }
      />

      {/* 积分进度：可用积分 + 每日上限 + 距奖励差额 */}
      <div className="flex items-center gap-2.5">
        <div className="h-[5px] flex-1 overflow-hidden rounded-full bg-accent-soft">
          <div
            className="h-full rounded-full bg-accent transition-all duration-500"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="shrink-0 text-[11px] text-muted tabular-nums">
          今日{" "}
          <span className="font-semibold text-ink2">
            {data.todayEarned >= 0 ? "+" : ""}
            {data.todayEarned}/{data.dailyCap}
          </span>
          {nearest && (
            <>
              {" · "}
              {nearest.affordable ? (
                <span className="font-semibold text-accent">可兑换「{nearest.name}」</span>
              ) : data.balance.debt > 0 ? (
                <span className="font-semibold text-warn">待归还 {data.balance.debt} 分</span>
              ) : (
                <>
                  距「{nearest.name}」<span className="font-semibold text-ink2">{nearest.gap}</span> 分
                </>
              )}
            </>
          )}
        </p>
      </div>

      <div className="flex items-baseline justify-between gap-3">
        <p className="flex items-baseline gap-1.5">
          <span
            className={cn(
              "text-2xl font-bold tabular-nums leading-none",
              data.balance.available < 0 ? "text-danger" : "text-accent",
            )}
          >
            {data.balance.available}
          </span>
          <span className="text-xs text-muted">
            {data.balance.available < 0 ? "负积分" : "可用积分"}
          </span>
        </p>
      </div>

      <RangeTabs value={range} onChange={setRange} />

      {notice && (
        <div
          role="status"
          className={cn(
            "animate-rise flex items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-sm",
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

      {data.tasks.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-3xl">🌱</p>
          <p className="mt-2 text-sm text-ink2">
            还没有习惯，去「设置」加一件想坚持的小事吧。
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-3 gap-x-2.5 gap-y-5 pt-1 sm:grid-cols-4 md:grid-cols-5">
          {data.tasks.map((task) => (
            <HabitCell
              key={task.id}
              task={task}
              businessDate={data.businessDate}
              range={range}
              pending={pendingTaskId === task.id}
              flash={flash && flash.taskId === task.id ? flash : null}
              onCheckin={(task) => {
                if (task.type === "duration" || task.type === "value") {
                  setValueInput("");
                  setValueTask(task);
                  return;
                }
                checkinMutation.mutate({ taskId: task.id });
              }}
            />
          ))}
        </div>
      )}

      <div className="flex items-center justify-center gap-2 pt-1 text-xs text-muted2">
        <Link
          href="/records"
          className="inline-flex items-center gap-1 transition-colors hover:text-accent"
        >
          查看全部记录
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
        <span>·</span>
        <span>
          业务日按每天 {data.dayBoundaryTime} 切换
          {isFetching ? " · 同步中" : ""}
        </span>
      </div>

      {valueTask && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-6">
          <div className="animate-rise w-full max-w-[390px] rounded-t-2xl bg-card p-4 sm:rounded-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">
                  {valueTask.iconEmoji} {valueTask.name}
                </p>
                <p className="mt-0.5 text-[11px] text-muted">
                  {valueTask.type === "duration" ? "记录本次分钟数" : "记录本次数值"} · 进度{" "}
                  {valueTask.progressCurrent}/{valueTask.progressTarget} {valueTask.unit}
                </p>
              </div>
              <button
                type="button"
                aria-label="关闭"
                className="shrink-0 rounded-md p-1 text-muted transition-colors hover:text-ink"
                onClick={() => setValueTask(null)}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              className="mt-3 space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                const amount = Number(valueInput);
                if (!Number.isInteger(amount) || amount <= 0) {
                  showNotice("error", "请填写大于 0 的整数");
                  return;
                }
                checkinMutation.mutate({ taskId: valueTask.id, value: amount });
                setValueTask(null);
                setValueInput("");
              }}
            >
              <label className="flex items-center gap-2 rounded-xl border border-line px-3 py-2">
                <input
                  autoFocus
                  type="number"
                  min={1}
                  inputMode="numeric"
                  value={valueInput}
                  onChange={(event) => setValueInput(event.target.value)}
                  placeholder="0"
                  className="min-w-0 flex-1 bg-transparent text-lg font-semibold tabular-nums text-ink outline-none placeholder:text-muted2"
                />
                <span className="shrink-0 text-xs text-muted">{valueTask.unit}</span>
              </label>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => setValueTask(null)}
                >
                  取消
                </Button>
                <Button type="submit" className="flex-1">
                  确认记录
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function TodaySkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-12 w-44 animate-pulse rounded-xl bg-subtle2" />
      <div className="h-2 animate-pulse rounded-full bg-subtle2" />
      <div className="h-9 animate-pulse rounded-xl bg-subtle2" />
      <div className="grid grid-cols-3 gap-x-2.5 gap-y-5">
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <div key={index} className="space-y-2">
            <div className="aspect-square w-full animate-pulse rounded-full bg-subtle2" />
            <div className="mx-auto h-3 w-14 animate-pulse rounded bg-subtle2" />
          </div>
        ))}
      </div>
    </div>
  );
}
