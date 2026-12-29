import { and, asc, eq } from "drizzle-orm";
import { getBusinessDate } from "@/domain";
import { getDb, type Tx } from "@/server/db";
import { tasks } from "@/server/db/schema";
import type { CreateTaskInput, UpdateTaskInput } from "@/shared/schemas";
import { AppError } from "@/shared/errors";
import { lockSettings } from "./settings";

export type TaskRow = typeof tasks.$inferSelect;

export interface TaskView {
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
  activeWeekdays: number[];
  startDate: string;
  status: "active" | "inactive" | "archived";
  createdAt: string;
}

export function toTaskView(row: TaskRow): TaskView {
  return {
    id: row.id,
    name: row.name,
    iconEmoji: row.iconEmoji,
    iconBg: row.iconBg,
    type: row.type,
    direction: row.direction,
    category: row.category,
    periodGoal: row.periodGoal,
    remindAt: row.remindAt,
    intervalRemind: row.intervalRemind,
    targetValue: row.targetValue,
    unit: row.unit,
    pointsPerHit: row.pointsPerHit,
    dailyCap: row.dailyCap,
    activeWeekdays: row.activeWeekdays,
    startDate: row.startDate,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  };
}

function assertDateString(value: string): void {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number.isNaN(Date.parse(`${value}T00:00:00Z`))
  ) {
    throw new AppError("E14", "开始日期格式不正确");
  }
}

export async function listTasks(userId: string): Promise<TaskView[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(tasks)
    .where(eq(tasks.userId, userId))
    .orderBy(asc(tasks.createdAt));
  return rows.map(toTaskView);
}

export async function createTask(
  tx: Tx,
  userId: string,
  input: CreateTaskInput,
): Promise<TaskView> {
  const settings = await lockSettings(tx, userId);
  const today = getBusinessDate(new Date(), settings.timezone, settings.dayBoundaryTime);

  const targetValue = input.type === "boolean" ? 1 : (input.targetValue ?? 2);
  const dailyCap = input.type === "boolean" ? 1 : targetValue;

  if (dailyCap * input.pointsPerHit > settings.taskCap) {
    throw new AppError(
      "E14",
      `单个任务每日最多 ${settings.taskCap} 分，请降低目标次数或单次积分`,
    );
  }

  const startDate = input.startDate ?? today;
  assertDateString(startDate);

  const [row] = await tx
    .insert(tasks)
    .values({
      userId,
      name: input.name,
      iconEmoji: input.iconEmoji ?? "🌱",
      iconBg: input.iconBg ?? "#E9F9EF",
      type: input.type,
      direction: input.direction ?? "earn",
      category: input.category?.trim() ? input.category.trim() : null,
      periodGoal: input.periodGoal ?? null,
      remindAt: input.remindAt ?? null,
      intervalRemind: input.intervalRemind ?? false,
      targetValue,
      unit: input.unit,
      pointsPerHit: input.pointsPerHit,
      dailyCap,
      activeWeekdays: input.activeWeekdays,
      startDate,
    })
    .returning();

  return toTaskView(row);
}

export async function updateTask(
  tx: Tx,
  userId: string,
  taskId: string,
  patch: UpdateTaskInput,
): Promise<TaskView> {
  const settings = await lockSettings(tx, userId);
  const [existing] = await tx
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)));

  if (!existing) throw new AppError("E13", "任务不存在");
  if (existing.status === "archived") {
    throw new AppError("E14", "已归档任务不可编辑");
  }

  const targetValue =
    existing.type === "boolean"
      ? 1
      : (patch.targetValue ?? existing.targetValue);
  const dailyCap = existing.type === "boolean" ? 1 : targetValue;
  const pointsPerHit = patch.pointsPerHit ?? existing.pointsPerHit;

  if (dailyCap * pointsPerHit > settings.taskCap) {
    throw new AppError(
      "E14",
      `单个任务每日最多 ${settings.taskCap} 分，请降低目标次数或单次积分`,
    );
  }

  const startDate = patch.startDate ?? existing.startDate;
  assertDateString(startDate);

  const [row] = await tx
    .update(tasks)
    .set({
      name: patch.name ?? existing.name,
      iconEmoji: patch.iconEmoji ?? existing.iconEmoji,
      iconBg: patch.iconBg ?? existing.iconBg,
      direction: patch.direction ?? existing.direction,
      category:
        patch.category === undefined
          ? existing.category
          : patch.category.trim() || null,
      periodGoal: patch.periodGoal ?? existing.periodGoal,
      remindAt: patch.remindAt ?? existing.remindAt,
      intervalRemind: patch.intervalRemind ?? existing.intervalRemind,
      targetValue,
      dailyCap,
      pointsPerHit,
      unit: patch.unit ?? existing.unit,
      activeWeekdays: patch.activeWeekdays ?? existing.activeWeekdays,
      startDate,
      updatedAt: new Date(),
    })
    .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
    .returning();

  return toTaskView(row);
}

export async function archiveTask(
  tx: Tx,
  userId: string,
  taskId: string,
): Promise<TaskView> {
  const [row] = await tx
    .update(tasks)
    .set({ status: "archived", updatedAt: new Date() })
    .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
    .returning();

  if (!row) throw new AppError("E13", "任务不存在");
  return toTaskView(row);
}
