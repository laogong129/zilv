import { and, desc, eq } from "drizzle-orm";
import {
  getBusinessDate,
  isUndoWithinWindow,
  UNDO_WINDOW_DAYS,
} from "@/domain";
import { getDb } from "@/server/db";
import { checkins, tasks } from "@/server/db/schema";
import { getSettings } from "./settings";

export interface CheckinRecordView {
  id: string;
  taskId: string;
  taskName: string;
  taskIconEmoji: string;
  taskIconBg: string;
  businessDate: string;
  status: "valid" | "revoked";
  createdAt: string;
  points: number;
  canUndo: boolean;
}

/** 全部打卡记录（含任务名与可撤销标记），按时间倒序 */
export async function listCheckinRecords(userId: string): Promise<CheckinRecordView[]> {
  const db = await getDb();
  const settings = await getSettings(userId);
  const currentBusinessDate = getBusinessDate(
    new Date(),
    settings.timezone,
    settings.dayBoundaryTime,
  );

  const rows = await db
    .select({
      id: checkins.id,
      taskId: checkins.taskId,
      taskName: tasks.name,
      taskIconEmoji: tasks.iconEmoji,
      taskIconBg: tasks.iconBg,
      businessDate: checkins.businessDate,
      status: checkins.status,
      createdAt: checkins.createdAt,
      pointsPerHit: tasks.pointsPerHit,
      direction: tasks.direction,
    })
    .from(checkins)
    .innerJoin(tasks, eq(checkins.taskId, tasks.id))
    .where(and(eq(checkins.userId, userId)))
    .orderBy(desc(checkins.createdAt));

  return rows.map((row) => ({
    id: row.id,
    taskId: row.taskId,
    taskName: row.taskName,
    taskIconEmoji: row.taskIconEmoji,
    taskIconBg: row.taskIconBg,
    businessDate: row.businessDate,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    points: row.direction === "deduct" ? -row.pointsPerHit : row.pointsPerHit,
    canUndo:
      row.status === "valid" &&
      isUndoWithinWindow(row.businessDate, currentBusinessDate, UNDO_WINDOW_DAYS),
  }));
}
