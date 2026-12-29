"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, ChevronRight, MoreHorizontal, Pencil, Plus, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { PageHeader } from "@/components/page-header";
import {
  EmojiPicker,
  ICON_BG_PALETTE,
} from "@/components/today/emoji-picker";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { apiRequest } from "@/lib/api";
import { WEEKDAY_OPTIONS } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { SettingsView, TaskView } from "@/shared/types";

interface Notice {
  kind: "success" | "error";
  text: string;
}

interface TaskFormValues {
  name: string;
  iconEmoji: string;
  iconBg: string;
  type: "boolean" | "count" | "duration" | "value";
  direction: "earn" | "deduct";
  category: string;
  periodGoal: number | null;
  remindAt: string | null;
  intervalRemind: boolean;
  targetValue: number;
  unit: string;
  pointsPerHit: number;
  activeWeekdays: number[];
  startDate: string;
}

type EditorState =
  | { mode: "create" }
  | { mode: "edit"; task: TaskView }
  | null;

const POINT_PRESETS = [1, 2, 3, 5, 10];

function useNotice() {
  const [notice, setNotice] = useState<Notice | null>(null);
  function showNotice(kind: Notice["kind"], text: string) {
    setNotice({ kind, text });
    window.setTimeout(() => {
      setNotice((current) => (current && current.text === text ? null : current));
    }, 4500);
  }
  return { notice, setNotice, showNotice };
}

function NoticeBar({
  notice,
  onClose,
}: {
  notice: Notice;
  onClose: () => void;
}) {
  return (
    <div
      role="status"
      className={cn(
        "animate-rise flex items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-sm",
        notice.kind === "success" ? "bg-accent-soft text-accent" : "bg-danger-soft text-danger",
      )}
    >
      <span>{notice.text}</span>
      <button
        type="button"
        aria-label="关闭提示"
        className="shrink-0 rounded-md p-0.5 opacity-60 transition-opacity hover:opacity-100"
        onClick={onClose}
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

/** 分组列表里的一行 */
function ListRow({
  icon,
  iconBg,
  label,
  value,
  onClick,
  danger,
}: {
  icon: React.ReactNode;
  iconBg?: string;
  label: string;
  value?: React.ReactNode;
  onClick?: () => void;
  danger?: boolean;
}) {
  const content = (
    <>
      <span className="flex min-w-0 items-center gap-2.5">
        <span
          aria-hidden
          className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[15px] leading-none"
          style={{ backgroundColor: iconBg ?? "var(--c-subtle)" }}
        >
          {icon}
        </span>
        <span
          className={cn(
            "truncate text-sm font-semibold",
            danger ? "text-danger" : "text-ink",
          )}
        >
          {label}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1 text-[13px] text-muted">
        {value}
        {onClick && <ChevronRight className="h-4 w-4 text-muted2" />}
      </span>
    </>
  );

  if (!onClick) {
    return <div className="flex min-h-[50px] items-center justify-between gap-3 px-3.5 py-3">{content}</div>;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[50px] w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors hover:bg-subtle"
    >
      {content}
    </button>
  );
}

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const { notice, setNotice, showNotice } = useNotice();
  const [editor, setEditor] = useState<EditorState>(null);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);

  const settingsQuery = useQuery({
    queryKey: ["settings"],
    queryFn: () => apiRequest<SettingsView>("/api/settings"),
  });
  const tasksQuery = useQuery({
    queryKey: ["tasks"],
    queryFn: () => apiRequest<TaskView[]>("/api/tasks"),
  });

  const saveSettingsMutation = useMutation({
    mutationFn: (body: { dayBoundaryTime: string; dailyCap: number; taskCap: number }) =>
      apiRequest<SettingsView>("/api/settings", { method: "PATCH", body }),
  });

  const createTaskMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      apiRequest<TaskView>("/api/tasks", { method: "POST", body }),
  });

  const updateTaskMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      apiRequest<TaskView>(`/api/tasks/${id}`, { method: "PATCH", body }),
  });

  const archiveTaskMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest<TaskView>(`/api/tasks/${id}/archive`, { method: "POST" }),
  });

  function invalidateTasks() {
    void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    void queryClient.invalidateQueries({ queryKey: ["today"] });
  }

  async function handleTaskSubmit(values: TaskFormValues) {
    const payload: Record<string, unknown> = {
      name: values.name.trim(),
      iconEmoji: values.iconEmoji,
      iconBg: values.iconBg,
      direction: values.direction,
      category: values.category.trim(),
      periodGoal: values.periodGoal ?? undefined,
      remindAt: values.remindAt ?? undefined,
      intervalRemind: values.intervalRemind,
      unit: values.unit.trim(),
      targetValue: values.type === "boolean" ? 1 : values.targetValue,
      pointsPerHit: values.pointsPerHit,
      activeWeekdays: values.activeWeekdays,
    };
    if (values.startDate) payload.startDate = values.startDate;

    if (editor?.mode === "edit") {
      await updateTaskMutation.mutateAsync({ id: editor.task.id, body: payload });
      showNotice("success", "习惯已更新，之后的打卡按新规则计分（历史记录不变）");
    } else {
      payload.type = values.type;
      await createTaskMutation.mutateAsync(payload);
      showNotice("success", "习惯已创建");
    }
    invalidateTasks();
    setEditor(null);
  }

  async function handleArchive(task: TaskView) {
    try {
      await archiveTaskMutation.mutateAsync(task.id);
      showNotice("success", `已归档「${task.name}」，历史记录保留`);
      invalidateTasks();
      if (editor?.mode === "edit" && editor.task.id === task.id) setEditor(null);
    } catch (archiveError) {
      showNotice(
        "error",
        archiveError instanceof Error ? archiveError.message : "归档失败",
      );
    }
  }

  const tasks = tasksQuery.data ?? [];
  const activeTasks = tasks.filter((task) => task.status !== "archived");
  const archivedTasks = tasks.filter((task) => task.status === "archived");
  const settings = settingsQuery.data;

  return (
    <div className="animate-rise space-y-3">
      <PageHeader
        title="设置"
        subtitle="计分规则与我的习惯"
        aside={
          editor?.mode !== "create" ? (
            <Button size="sm" onClick={() => setEditor({ mode: "create" })}>
              <Plus className="h-3.5 w-3.5" />
              新建
            </Button>
          ) : undefined
        }
      />

      {notice && <NoticeBar notice={notice} onClose={() => setNotice(null)} />}

      {/* 计分规则 */}
      <p className="px-1 pt-1 text-[11px] font-semibold tracking-wider text-muted2">
        计分规则
      </p>
      <div className="overflow-hidden rounded-2xl bg-card">
        <ListRow
          icon="🕓"
          label="日界时间"
          value={settings?.dayBoundaryTime ?? "—"}
        />
        <div className="mx-3.5 h-px bg-line" />
        <ListRow
          icon="🎯"
          label="全账户每日上限"
          value={settings ? `${settings.dailyCap} 分` : "—"}
        />
        <div className="mx-3.5 h-px bg-line" />
        <ListRow
          icon="📌"
          label="单任务每日上限"
          value={settings ? `${settings.taskCap} 分` : "—"}
        />
        <div className="mx-3.5 h-px bg-line" />
        <ListRow
          icon="⚙️"
          label={rulesOpen ? "收起调整" : "调整计分规则"}
          onClick={() => setRulesOpen((current) => !current)}
        />
      </div>

      {rulesOpen && settings && (
        <SettingsForm
          key={`${settings.dayBoundaryTime}-${settings.dailyCap}-${settings.taskCap}`}
          initial={{
            dayBoundaryTime: settings.dayBoundaryTime,
            dailyCap: settings.dailyCap,
            taskCap: settings.taskCap,
          }}
          timezone={settings.timezone}
          onSubmit={async (values) => {
            try {
              await saveSettingsMutation.mutateAsync(values);
              showNotice("success", "设置已保存，仅对之后的业务日期生效");
              void queryClient.invalidateQueries({ queryKey: ["settings"] });
              void queryClient.invalidateQueries({ queryKey: ["today"] });
              setRulesOpen(false);
            } catch (settingsError) {
              showNotice(
                "error",
                settingsError instanceof Error ? settingsError.message : "保存失败",
              );
            }
          }}
        />
      )}

      {/* 我的习惯 */}
      <p className="px-1 pt-2 text-[11px] font-semibold tracking-wider text-muted2">
        我的习惯
      </p>

      {editor?.mode === "create" && (
        <div className="rounded-2xl bg-card p-3.5">
          <TaskForm
            key="create"
            initial={null}
            taskCap={settings?.taskCap ?? 2}
            onSubmit={handleTaskSubmit}
            onCancel={() => setEditor(null)}
          />
        </div>
      )}

      {tasksQuery.isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((index) => (
            <div key={index} className="h-14 animate-pulse rounded-2xl bg-subtle" />
          ))}
        </div>
      ) : tasksQuery.isError ? (
        <Card className="p-4 text-sm text-muted">
          习惯加载失败：
          {tasksQuery.error instanceof Error ? tasksQuery.error.message : "未知错误"}
        </Card>
      ) : tasks.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-3xl">🌱</p>
          <p className="mt-2 text-sm text-muted">还没有习惯，点右上角「新建」添加第一个。</p>
        </Card>
      ) : (
        <div className="overflow-hidden rounded-2xl bg-card">
          {[...activeTasks, ...archivedTasks].map((task, index) => {
            const archived = task.status === "archived";
            const editing = editor?.mode === "edit" && editor.task.id === task.id;
            return (
              <div key={task.id}>
                {index > 0 && <div className="mx-3.5 h-px bg-line" />}
                <div className="flex items-center gap-2 px-3.5 py-3">
                  <button
                    type="button"
                    disabled={archived}
                    onClick={() => setEditor({ mode: "edit", task })}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left disabled:cursor-default"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "grid h-9 w-9 shrink-0 place-items-center rounded-full text-lg leading-none",
                        archived && "opacity-50",
                      )}
                      style={{ backgroundColor: task.iconBg }}
                    >
                      {task.iconEmoji}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block truncate text-sm font-semibold",
                          archived ? "text-muted" : "text-ink",
                        )}
                      >
                        {task.name}
                        {archived && (
                          <span className="ml-1.5 text-[10px] font-normal text-muted2">
                            已归档
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-muted">
                        {task.type === "boolean"
                          ? "每天 1 次"
                          : `每天 ${task.targetValue} ${task.unit}`}{" "}
                        · {task.direction === "deduct" ? "-" : "+"}
                        {task.pointsPerHit} 分
                      </span>
                    </span>
                    {!archived && <ChevronRight className="h-4 w-4 shrink-0 text-muted2" />}
                  </button>

                  {!archived && (
                    <div className="relative shrink-0">
                      <button
                        type="button"
                        aria-label="更多操作"
                        onClick={() =>
                          setMenuOpenId(menuOpenId === task.id ? null : task.id)
                        }
                        className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-subtle hover:text-ink"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                      {menuOpenId === task.id && (
                        <>
                          <div
                            className="fixed inset-0 z-10"
                            onClick={() => setMenuOpenId(null)}
                          />
                          <div className="absolute right-0 z-20 mt-1 w-32 rounded-xl border border-line bg-card p-1 shadow-lg">
                            <button
                              type="button"
                              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink2 transition-colors hover:bg-subtle"
                              onClick={() => {
                                setMenuOpenId(null);
                                setEditor({ mode: "edit", task });
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                              编辑
                            </button>
                            <button
                              type="button"
                              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-danger transition-colors hover:bg-danger-soft"
                              disabled={archiveTaskMutation.isPending}
                              onClick={() => {
                                setMenuOpenId(null);
                                void handleArchive(task);
                              }}
                            >
                              <Archive className="h-4 w-4" />
                              归档
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {editing && (
                  <div className="border-t border-line bg-subtle/40 p-3.5">
                    <TaskForm
                      key={task.id}
                      initial={task}
                      taskCap={settings?.taskCap ?? 2}
                      onSubmit={handleTaskSubmit}
                      onCancel={() => setEditor(null)}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------- 计分规则表单 ---------- */

function SettingsForm({
  initial,
  timezone,
  onSubmit,
}: {
  initial: { dayBoundaryTime: string; dailyCap: number; taskCap: number };
  timezone: string;
  onSubmit: (values: {
    dayBoundaryTime: string;
    dailyCap: number;
    taskCap: number;
  }) => Promise<void>;
}) {
  const [dayBoundaryTime, setDayBoundaryTime] = useState(initial.dayBoundaryTime);
  const [dailyCap, setDailyCap] = useState(String(initial.dailyCap));
  const [taskCap, setTaskCap] = useState(String(initial.taskCap));
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSubmit({
        dayBoundaryTime,
        dailyCap: Number(dailyCap),
        taskCap: Number(taskCap),
      });
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "h-11 w-full rounded-xl bg-subtle px-3 text-sm text-ink outline-none focus:ring-2 focus:ring-accent/40";

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl bg-card p-3.5">
      <div className="grid gap-2.5 sm:grid-cols-3">
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-semibold text-muted">日界时间</span>
          <input
            type="time"
            value={dayBoundaryTime}
            onChange={(event) => setDayBoundaryTime(event.target.value)}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-semibold text-muted">
            全账户每日上限
          </span>
          <input
            type="number"
            min={1}
            max={100}
            value={dailyCap}
            onChange={(event) => setDailyCap(event.target.value)}
            className={cn(inputClass, "tabular-nums")}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-semibold text-muted">
            单任务每日上限
          </span>
          <input
            type="number"
            min={1}
            max={20}
            value={taskCap}
            onChange={(event) => setTaskCap(event.target.value)}
            className={cn(inputClass, "tabular-nums")}
          />
        </label>
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] leading-relaxed text-muted2">
          时区 {timezone} · 修改仅对之后的业务日期生效
        </p>
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? "保存中" : "保存"}
        </Button>
      </div>
    </form>
  );
}

/* ---------- 习惯表单（对标设计稿 v3） ---------- */

function TaskForm({
  initial,
  taskCap,
  onSubmit,
  onCancel,
}: {
  initial: TaskView | null;
  taskCap: number;
  onSubmit: (values: TaskFormValues) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [iconEmoji, setIconEmoji] = useState(initial?.iconEmoji ?? "🌱");
  const [iconBg, setIconBg] = useState(initial?.iconBg ?? "#2ED573");
  const [type, setType] = useState<"boolean" | "count" | "duration" | "value">(
    initial?.type ?? "count",
  );
  const [direction, setDirection] = useState<"earn" | "deduct">(
    initial?.direction ?? "earn",
  );
  const [category, setCategory] = useState(initial?.category ?? "");
  const [periodGoal, setPeriodGoal] = useState(
    initial?.periodGoal ? String(initial.periodGoal) : "",
  );
  const [remindAt, setRemindAt] = useState(initial?.remindAt ?? "");
  const [intervalRemind, setIntervalRemind] = useState(
    initial?.intervalRemind ?? false,
  );
  const [targetValue, setTargetValue] = useState(
    String(initial && initial.type !== "boolean" ? initial.targetValue : 2),
  );
  const [unit, setUnit] = useState(initial?.unit ?? "次");
  const [pointsPerHit, setPointsPerHit] = useState(String(initial?.pointsPerHit ?? 1));
  const [weekdays, setWeekdays] = useState<number[]>(
    initial?.activeWeekdays ?? [0, 1, 2, 3, 4, 5, 6],
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isEdit = initial !== null;
  const isCount = type === "boolean" || type === "count";
  const target = type === "boolean" ? 1 : Number(targetValue) || 0;
  const points = Number(pointsPerHit) || 0;
  const dailyPoints = target * points;
  const overCap = dailyPoints > taskCap;

  function toggleWeekday(day: number) {
    setWeekdays((current) =>
      current.includes(day)
        ? current.filter((item) => item !== day)
        : [...current, day].sort((a, b) => a - b),
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("请输入习惯名称");
      return;
    }
    if (!unit.trim()) {
      setError("请输入单位");
      return;
    }
    if ((type === "count" || type === "duration" || type === "value") &&
        (!Number.isInteger(Number(targetValue)) || Number(targetValue) < 1)) {
      setError("每日目标需为不小于 1 的整数");
      return;
    }
    if (!Number.isInteger(points) || points < 1) {
      setError("奖励分需为不小于 1 的整数");
      return;
    }
    if (weekdays.length === 0) {
      setError("至少选择一天");
      return;
    }
    if (overCap) {
      setError(`单个习惯每日最多 ${taskCap} 分，请降低目标次数或单次积分`);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        name: name.trim(),
        iconEmoji,
        iconBg,
        type,
        direction,
        category,
        periodGoal: periodGoal ? Number(periodGoal) : null,
        remindAt: remindAt || null,
        intervalRemind,
        targetValue: type === "boolean" ? 1 : Number(targetValue),
        unit: unit.trim(),
        pointsPerHit: points,
        activeWeekdays: [...weekdays].sort((a, b) => a - b),
        startDate: initial?.startDate ?? "",
      });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "保存失败");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2.5">
      {/* 底色 */}
      <div className="rounded-2xl bg-card p-3.5">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-[13px] font-bold text-ink">底色</span>
          <span className="text-[11px] font-semibold text-accent">
            {isEdit ? "保存后同步首页" : "首页圆形背景"}
          </span>
        </div>
        <div className="grid grid-cols-6 gap-2 sm:grid-cols-12">
          {ICON_BG_PALETTE.map((color) => (
            <button
              key={color}
              type="button"
              aria-label={`底色 ${color}`}
              onClick={() => setIconBg(color)}
              className={cn(
                "grid aspect-square place-items-center rounded-full transition-transform",
                color === iconBg ? "ring-2 ring-accent ring-offset-2 ring-offset-card" : "hover:scale-105",
              )}
              style={{ backgroundColor: color }}
            >
              {color === iconBg && (
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 12.5 9.5 18 20 6.5" />
                </svg>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* 图标 + 名称 */}
      <div className="rounded-2xl bg-card p-3.5">
        <div className="mb-2.5 text-[13px] font-bold text-ink">图标</div>
        <div className="flex items-center gap-2.5 rounded-xl bg-subtle px-3 py-2">
          <span
            aria-hidden
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-xl leading-none"
            style={{ backgroundColor: iconBg }}
          >
            {iconEmoji}
          </span>
          <input
            type="text"
            value={name}
            maxLength={30}
            placeholder="例如：喝水、阅读 30 分钟"
            onChange={(event) => setName(event.target.value)}
            className="h-8 min-w-0 flex-1 bg-transparent text-sm font-medium text-ink outline-none placeholder:text-muted2"
          />
        </div>
        <div className="mt-2.5">
          <EmojiPicker emoji={iconEmoji} bg={iconBg} onChange={setIconEmoji} />
        </div>
      </div>

      {/* 分类 */}
      <div className="rounded-2xl bg-card px-3.5 py-3">
        <div className="flex items-center justify-between gap-3">
          <span className="shrink-0 text-[13px] font-bold text-ink">分类</span>
          <input
            type="text"
            value={category}
            maxLength={12}
            placeholder="无"
            onChange={(event) => setCategory(event.target.value)}
            className="h-8 min-w-0 flex-1 bg-transparent text-right text-[13px] text-ink2 outline-none placeholder:text-muted2"
          />
        </div>
      </div>

      {/* 奖励分 */}
      <div className="rounded-2xl bg-card p-3.5">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-[13px] font-bold text-ink">奖励分</span>
          <span className="flex rounded-full bg-subtle2 p-0.5">
            {(
              [
                { value: "earn", label: "加分" },
                { value: "deduct", label: "扣分" },
              ] as const
            ).map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setDirection(option.value)}
                className={cn(
                  "rounded-full px-3 py-1 text-[11px] font-semibold transition-colors",
                  direction === option.value
                    ? "bg-subtle text-ink"
                    : "text-muted hover:text-ink2",
                )}
              >
                {option.label}
              </button>
            ))}
          </span>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-0.5">
          {POINT_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setPointsPerHit(String(preset))}
              className={cn(
                "shrink-0 rounded-full px-3.5 py-2 text-[13px] font-bold tabular-nums transition-colors",
                points === preset
                  ? direction === "deduct"
                    ? "bg-danger text-white"
                    : "bg-accent text-accent-ink"
                  : "bg-subtle text-ink2 hover:bg-subtle2",
              )}
            >
              {direction === "deduct" ? "-" : "+"}
              {preset}
            </button>
          ))}
          <input
            type="number"
            min={1}
            max={10}
            value={pointsPerHit}
            onChange={(event) => setPointsPerHit(event.target.value)}
            aria-label="自定义奖励分"
            className="h-[38px] w-16 shrink-0 rounded-full bg-subtle px-3 text-center text-[13px] font-bold tabular-nums text-ink outline-none focus:ring-2 focus:ring-accent/40"
          />
        </div>
      </div>

      {/* 记录类型 */}
      <div className="rounded-2xl bg-card p-3.5">
        <div className="mb-2.5 text-[13px] font-bold text-ink">记录类型</div>
        <div className="flex gap-1 rounded-xl bg-subtle p-1">
          {(
            [
              { value: "count", label: "次数" },
              { value: "duration", label: "时长" },
              { value: "value", label: "数值" },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              disabled={isEdit}
              onClick={() => {
                setType(option.value);
                if (option.value === "duration") {
                  setUnit("分钟");
                  setTargetValue((current) => (current === "2" ? "30" : current));
                } else if (option.value === "value") {
                  setUnit("个");
                } else if (unit === "分钟" || unit === "个") {
                  setUnit("次");
                }
              }}
              className={cn(
                "flex-1 rounded-lg py-2 text-[13px] font-semibold transition-colors",
                type === option.value || (option.value === "count" && type === "boolean")
                  ? "bg-subtle2 text-ink"
                  : "text-muted hover:text-ink2",
                isEdit &&
                  type !== option.value &&
                  !(option.value === "count" && type === "boolean") &&
                  "opacity-40",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>

        {!isCount || type === "count" ? (
          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold text-muted">
                {type === "duration" ? "每日目标（分钟）" : type === "value" ? "每日目标" : "每日目标"}
              </span>
              <input
                type="number"
                min={1}
                max={9999}
                value={targetValue}
                onChange={(event) => setTargetValue(event.target.value)}
                className="h-11 w-full rounded-xl bg-subtle px-3 text-sm tabular-nums text-ink outline-none focus:ring-2 focus:ring-accent/40"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold text-muted">单位</span>
              <input
                type="text"
                value={unit}
                maxLength={6}
                placeholder="次 / 杯 / 分钟"
                onChange={(event) => setUnit(event.target.value)}
                className="h-11 w-full rounded-xl bg-subtle px-3 text-sm text-ink outline-none placeholder:text-muted2 focus:ring-2 focus:ring-accent/40"
              />
            </label>
          </div>
        ) : null}

        <p
          className={cn(
            "mt-2.5 rounded-lg px-2.5 py-1.5 text-[11px]",
            overCap ? "bg-danger-soft text-danger" : "bg-accent-soft text-accent",
          )}
        >
          单个习惯每日可得{" "}
          <span className="font-bold tabular-nums">{dailyPoints}</span> 分（上限 {taskCap} 分）
        </p>
      </div>

      {/* 周期目标 */}
      <div className="rounded-2xl bg-card px-3.5 py-3">
        <div className="flex items-center justify-between gap-3">
          <span className="shrink-0 text-[13px] font-bold text-ink">周期目标</span>
          <div className="flex min-w-0 items-center gap-1.5 text-[13px] text-muted">
            <span>每周</span>
            <input
              type="number"
              min={1}
              max={31}
              value={periodGoal}
              placeholder="无"
              onChange={(event) => setPeriodGoal(event.target.value)}
              className="h-8 w-12 rounded-lg bg-subtle text-center text-[13px] tabular-nums text-ink outline-none placeholder:text-muted2 focus:ring-2 focus:ring-accent/40"
            />
            <span>次</span>
          </div>
        </div>
      </div>

      {/* 提醒 */}
      <div className="rounded-2xl bg-card px-3.5">
        <div className="flex items-center justify-between gap-3 border-b border-line py-3">
          <span className="shrink-0 text-[13px] font-bold text-ink">定期提醒</span>
          <div className="flex items-center gap-2.5">
            {remindAt && (
              <input
                type="time"
                value={remindAt}
                onChange={(event) => setRemindAt(event.target.value)}
                className="h-8 rounded-lg bg-subtle px-2 text-[13px] tabular-nums text-ink outline-none focus:ring-2 focus:ring-accent/40"
              />
            )}
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(remindAt)}
              onClick={() => setRemindAt(remindAt ? "" : "21:00")}
              className={cn(
                "relative h-6 w-11 shrink-0 rounded-full transition-colors",
                remindAt ? "bg-accent" : "bg-subtle2",
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all",
                  remindAt ? "left-[22px]" : "left-0.5",
                )}
              />
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 py-3">
          <span className="shrink-0 text-[13px] font-bold text-ink">间隔提醒</span>
          <button
            type="button"
            role="switch"
            aria-checked={intervalRemind}
            onClick={() => setIntervalRemind((current) => !current)}
            className={cn(
              "relative h-6 w-11 shrink-0 rounded-full transition-colors",
              intervalRemind ? "bg-accent" : "bg-subtle2",
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all",
                intervalRemind ? "left-[22px]" : "left-0.5",
              )}
            />
          </button>
        </div>
        <p className="pb-2.5 text-[10.5px] leading-relaxed text-muted2">
          提醒设置会保存，但当前版本尚未接入推送通知，到点不会弹出提醒。
        </p>
      </div>

      {/* 生效星期 */}
      <div className="rounded-2xl bg-card p-3.5">
        <div className="mb-2.5 text-[13px] font-bold text-ink">生效星期</div>
        <div className="flex flex-wrap gap-1.5">
          {WEEKDAY_OPTIONS.map((option) => {
            const selected = weekdays.includes(option.value);
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => toggleWeekday(option.value)}
                className={cn(
                  "h-8 rounded-lg px-2.5 text-xs font-semibold transition-colors",
                  selected
                    ? "bg-accent text-accent-ink"
                    : "bg-subtle text-muted hover:text-ink2",
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <p className="rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger">{error}</p>
      )}

      <div className="flex items-center gap-2 pt-0.5">
        <Button variant="ghost" size="sm" onClick={onCancel} disabled={submitting}>
          取消
        </Button>
        <Button
          type="submit"
          className="h-12 flex-1 rounded-2xl text-[15px] font-bold"
          disabled={submitting || overCap}
        >
          {submitting ? "保存中" : "保存习惯"}
        </Button>
      </div>
    </form>
  );
}
