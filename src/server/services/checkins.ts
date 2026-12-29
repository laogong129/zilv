import { and, eq, inArray } from "drizzle-orm";
import {
  decideCheckin,
  getBusinessDate,
  isTaskScheduledOn,
  isUndoWithinWindow,
  UNDO_WINDOW_DAYS,
  type BalanceState,
} from "@/domain";
import type { Tx } from "@/server/db";
import { checkins, pointLedger, tasks } from "@/server/db/schema";
import { AppError } from "@/shared/errors";
import { applyLedgerDelta } from "./ledger";
import { lockSettings } from "./settings";

export type CheckinRow = typeof checkins.$inferSelect;

export interface CheckinView {
  id: string;
  taskId: string;
  businessDate: string;
  hitSeq: number;
  status: "valid" | "revoked";
  createdAt: string;
  revokedAt: string | null;
}

export function toCheckinView(row: CheckinRow): CheckinView {
  return {
    id: row.id,
    taskId: row.taskId,
    businessDate: row.businessDate,
    hitSeq: row.hitSeq,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
  };
}

export interface CheckinResult {
  checkin: CheckinView;
  balance: BalanceState;
  businessDate: string;
  todayEarned: number;
  absorbedAmount: number;
  creditedAmount: number;
}

/**
 * 打卡（事务内执行）：
 * 行锁用户设置 → 校验任务与排期 → 校验重复与上限 → 写打卡 → 追加得分流水。
 */
export async function createCheckin(
  tx: Tx,
  userId: string,
  taskId: string,
  input: { value?: number } = {},
): Promise<CheckinResult> {
  const settings = await lockSettings(tx, userId);
  const [task] = await tx
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)));

  if (!task || task.status !== "active") {
    throw new AppError("E13", "任务不存在或已停用");
  }

  const now = new Date();
  const businessDate = getBusinessDate(
    now,
    settings.timezone,
    settings.dayBoundaryTime,
  );

  if (
    !isTaskScheduledOn(
      { startDate: task.startDate, activeWeekdays: task.activeWeekdays },
      businessDate,
    )
  ) {
    throw new AppError("E14", "该任务今天不在生效计划内");
  }

  const todaysCheckins = await tx
    .select()
    .from(checkins)
    .where(
      and(
        eq(checkins.userId, userId),
        eq(checkins.taskId, taskId),
        eq(checkins.businessDate, businessDate),
      ),
    );

  const validHits = todaysCheckins.filter((c) => c.status === "valid").length;
  const totalHits = todaysCheckins.length;

  const ledgerRows = await tx
    .select({ delta: pointLedger.delta, type: pointLedger.type })
    .from(pointLedger)
    .where(
      and(
        eq(pointLedger.userId, userId),
        eq(pointLedger.businessDate, businessDate),
        inArray(pointLedger.type, ["task_earn", "task_penalty", "checkin_reversal"]),
      ),
    );
  // 日上限按 I7 统计当日 task_earn 总额（撤销不返还配额，扣分不占配额）
  const accountEarnedToday = ledgerRows
    .filter((row) => row.type === "task_earn")
    .reduce((sum, row) => sum + row.delta, 0);
  const todayNetEarned = ledgerRows.reduce((sum, row) => sum + row.delta, 0);

  const decision = decideCheckin({
    task: {
      type: task.type,
      direction: task.direction,
      pointsPerHit: task.pointsPerHit,
      dailyCap: task.dailyCap,
    },
    accountDailyCap: settings.dailyCap,
    validTaskHitsToday: validHits,
    accountEarnedToday,
    hasValidCheckinToday: validHits > 0,
  });

  if (!decision.ok) {
    if (decision.code === "CHECKIN_DUPLICATE") throw new AppError("E02");
    throw new AppError("E03");
  }

  // 时长/数值型必须带上本次记录的数值
  let recordedValue: number | null = null;
  if (task.type === "duration" || task.type === "value") {
    const raw = input.value;
    if (!Number.isInteger(raw) || (raw ?? 0) <= 0) {
      throw new AppError("E14", "请填写大于 0 的数值");
    }
    recordedValue = raw as number;
  }

  const [created] = await tx
    .insert(checkins)
    .values({
      userId,
      taskId,
      businessDate,
      hitSeq: totalHits + 1,
      value: recordedValue,
    })
    .returning();

  const applied = await applyLedgerDelta(tx, {
    userId,
    occurredAt: now,
    businessDate,
    delta: decision.delta,
    type: task.direction === "deduct" ? "task_penalty" : "task_earn",
    sourceType: "checkin",
    sourceId: created.id,
  });

  return {
    checkin: toCheckinView(created),
    balance: applied.state,
    businessDate,
    todayEarned: todayNetEarned + decision.delta,
    absorbedAmount: applied.absorbedAmount,
    creditedAmount: applied.creditedAmount,
  };
}

export interface UndoCheckinResult {
  checkin: CheckinView;
  balance: BalanceState;
}

/**
 * 撤销打卡（事务内执行）：
 * 7 个业务日内可撤销 → 原检查记录标 revoked、原流水保留 → 追加反向流水（不足转待归还）。
 */
export async function undoCheckin(
  tx: Tx,
  userId: string,
  checkinId: string,
): Promise<UndoCheckinResult> {
  const settings = await lockSettings(tx, userId);
  const [checkin] = await tx
    .select()
    .from(checkins)
    .where(and(eq(checkins.id, checkinId), eq(checkins.userId, userId)));

  if (!checkin) throw new AppError("E13", "打卡记录不存在");
  if (checkin.status === "revoked") {
    throw new AppError("E14", "该打卡已经撤销");
  }

  const now = new Date();
  const currentBusinessDate = getBusinessDate(
    now,
    settings.timezone,
    settings.dayBoundaryTime,
  );

  if (
    !isUndoWithinWindow(
      checkin.businessDate,
      currentBusinessDate,
      UNDO_WINDOW_DAYS,
    )
  ) {
    throw new AppError("E05");
  }

  const [original] = await tx
    .select()
    .from(pointLedger)
    .where(
      and(
        eq(pointLedger.userId, userId),
        inArray(pointLedger.type, ["task_earn", "task_penalty"]),
        eq(pointLedger.sourceType, "checkin"),
        eq(pointLedger.sourceId, checkin.id),
      ),
    );

  if (!original) {
    throw new AppError("E99", "找不到原得分流水");
  }

  await tx
    .update(checkins)
    .set({ status: "revoked", revokedAt: now })
    .where(eq(checkins.id, checkinId));

  const applied = await applyLedgerDelta(tx, {
    userId,
    occurredAt: now,
    businessDate: currentBusinessDate,
    delta: -original.delta,
    type: "checkin_reversal",
    sourceType: "checkin",
    sourceId: checkin.id,
  });

  const [revoked] = await tx
    .select()
    .from(checkins)
    .where(eq(checkins.id, checkinId));

  return { checkin: toCheckinView(revoked), balance: applied.state };
}
