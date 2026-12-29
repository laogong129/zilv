import { and, desc, eq } from "drizzle-orm";
import {
  buildAbsorbNote,
  planLedgerEntry,
  type BalanceState,
  type LedgerType,
} from "@/domain";
import { getDb, type Tx } from "@/server/db";
import { pointLedger, userSettings } from "@/server/db/schema";
import { AppError } from "@/shared/errors";

export interface ApplyLedgerParams {
  userId: string;
  occurredAt: Date;
  businessDate: string;
  delta: number;
  type: LedgerType;
  sourceType: string;
  sourceId: string;
  note?: string | null;
}

/**
 * 所有积分变动的唯一入口（必须在事务内调用）。
 * 对 user_settings 行加 FOR UPDATE 行锁，读双数值 → 计算冲抵 → 追加流水 → 更新余额。
 */
export async function applyLedgerDelta(
  tx: Tx,
  params: ApplyLedgerParams,
): Promise<{ state: BalanceState; absorbedAmount: number; creditedAmount: number }> {
  const [settings] = await tx
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, params.userId))
    .for("update");

  if (!settings) {
    throw new AppError("E12", "账户尚未初始化");
  }

  let plan;
  try {
    plan = planLedgerEntry(
      { available: settings.availablePoints, debt: settings.debtQuota },
      params.delta,
    );
  } catch {
    throw new AppError("E99", "账本计算失败");
  }

  const absorbNote = buildAbsorbNote(plan);
  const note = [params.note, absorbNote].filter(Boolean).join(" · ") || null;

  await tx.insert(pointLedger).values({
    userId: params.userId,
    occurredAt: params.occurredAt,
    businessDate: params.businessDate,
    delta: plan.delta,
    type: params.type,
    sourceType: params.sourceType,
    sourceId: params.sourceId,
    absorbedAmount: plan.absorbedAmount,
    creditedAmount: plan.creditedAmount,
    note,
  });

  await tx
    .update(userSettings)
    .set({
      availablePoints: plan.available,
      debtQuota: plan.debt,
      updatedAt: params.occurredAt,
    })
    .where(eq(userSettings.userId, params.userId));

  return {
    state: { available: plan.available, debt: plan.debt },
    absorbedAmount: plan.absorbedAmount,
    creditedAmount: plan.creditedAmount,
  };
}

export interface LedgerEntryView {
  id: string;
  occurredAt: string;
  businessDate: string;
  delta: number;
  type: LedgerType;
  sourceType: string;
  sourceId: string;
  absorbedAmount: number;
  creditedAmount: number;
  note: string | null;
}

export async function listLedger(
  userId: string,
  limit = 50,
): Promise<LedgerEntryView[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(pointLedger)
    .where(eq(pointLedger.userId, userId))
    .orderBy(desc(pointLedger.occurredAt))
    .limit(Math.min(Math.max(limit, 1), 200));

  return rows.map((row) => ({
    id: row.id,
    occurredAt: row.occurredAt.toISOString(),
    businessDate: row.businessDate,
    delta: row.delta,
    type: row.type,
    sourceType: row.sourceType,
    sourceId: row.sourceId,
    absorbedAmount: row.absorbedAmount,
    creditedAmount: row.creditedAmount,
    note: row.note,
  }));
}

export async function sumTaskEarnForDate(
  userId: string,
  businessDate: string,
): Promise<number> {
  const db = await getDb();
  const rows = await db
    .select({ delta: pointLedger.delta })
    .from(pointLedger)
    .where(
      and(
        eq(pointLedger.userId, userId),
        eq(pointLedger.businessDate, businessDate),
        eq(pointLedger.type, "task_earn"),
      ),
    );
  return rows.reduce((sum, row) => sum + row.delta, 0);
}
