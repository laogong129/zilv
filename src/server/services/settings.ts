import { eq } from "drizzle-orm";
import { assertValidTimezone, parseDayBoundary } from "@/domain";
import { getDb, type Tx } from "@/server/db";
import { userSettings } from "@/server/db/schema";
import type { SettingsPatch } from "@/shared/schemas";
import { AppError } from "@/shared/errors";

export type SettingsRow = typeof userSettings.$inferSelect;

export interface SettingsView {
  userId: string;
  dayBoundaryTime: string;
  timezone: string;
  availablePoints: number;
  debtQuota: number;
  dailyCap: number;
  taskCap: number;
}

export function toSettingsView(row: SettingsRow): SettingsView {
  return {
    userId: row.userId,
    dayBoundaryTime: row.dayBoundaryTime,
    timezone: row.timezone,
    availablePoints: row.availablePoints,
    debtQuota: row.debtQuota,
    dailyCap: row.dailyCap,
    taskCap: row.taskCap,
  };
}

export async function getSettings(userId: string): Promise<SettingsView> {
  const db = await getDb();
  const [existing] = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, userId));
  if (existing) return toSettingsView(existing);

  await db.insert(userSettings).values({ userId }).onConflictDoNothing();
  const [created] = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, userId));
  return toSettingsView(created);
}

/** 事务内锁定设置行；不存在时先创建默认行 */
export async function lockSettings(tx: Tx, userId: string): Promise<SettingsRow> {
  let [row] = await tx
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .for("update");

  if (!row) {
    await tx.insert(userSettings).values({ userId }).onConflictDoNothing();
    [row] = await tx
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, userId))
      .for("update");
  }
  return row;
}

export async function updateSettings(
  tx: Tx,
  userId: string,
  patch: SettingsPatch,
): Promise<SettingsView> {
  await lockSettings(tx, userId);

  if (patch.dayBoundaryTime !== undefined) {
    try {
      parseDayBoundary(patch.dayBoundaryTime);
    } catch {
      throw new AppError("E14", "日界格式应为 HH:mm");
    }
  }
  if (patch.timezone !== undefined) {
    try {
      assertValidTimezone(patch.timezone);
    } catch {
      throw new AppError("E14", "时区不合法");
    }
  }

  await tx
    .update(userSettings)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(userSettings.userId, userId));

  const [row] = await tx
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, userId));
  return toSettingsView(row);
}
