import { eq } from "drizzle-orm";
import { getBusinessDate } from "@/domain";
import { LOCAL_USER_ID } from "@/server/auth";
import type { Db } from "./index";
import { rewards, tasks, userSettings } from "./schema";

const ALL_WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

interface TaskTemplate {
  name: string;
  iconEmoji: string;
  iconBg: string;
  type: "boolean" | "count";
  targetValue: number;
  unit: string;
  pointsPerHit: number;
  dailyCap: number;
}

const TASK_TEMPLATES: TaskTemplate[] = [
  { name: "早起", iconEmoji: "🌅", iconBg: "#FFD8BE", type: "boolean", targetValue: 1, unit: "次", pointsPerHit: 1, dailyCap: 1 },
  { name: "喝水", iconEmoji: "🥛", iconBg: "#C9946B", type: "count", targetValue: 2, unit: "杯", pointsPerHit: 1, dailyCap: 2 },
  { name: "阅读 30 分钟", iconEmoji: "📖", iconBg: "#DCD0F0", type: "boolean", targetValue: 1, unit: "次", pointsPerHit: 1, dailyCap: 1 },
  { name: "运动 20 分钟", iconEmoji: "🏃", iconBg: "#FFD1DC", type: "boolean", targetValue: 1, unit: "次", pointsPerHit: 1, dailyCap: 1 },
  { name: "背单词", iconEmoji: "📚", iconBg: "#D7EBC8", type: "count", targetValue: 2, unit: "组", pointsPerHit: 1, dailyCap: 2 },
];

const DEMO_REWARDS = [
  { name: "一杯奶茶", description: "下午茶自由，少糖去冰", price: 18, image: "🧋" },
  { name: "看一部想看的电影", description: "周末窝在沙发里看完", price: 35, image: "🎬" },
  { name: "买一本想读的书", description: "纸质书，读完可以送人", price: 60, image: "📚" },
];

/**
 * 本地 P1 骨架的示例数据（幂等）：
 * - 默认设置：日界 04:00 / Asia/Shanghai / 每日上限 10 分 / 单任务上限 2 分
 * - 5 个内置任务模板
 * - 3 个示例奖励（P2 开放兑换与编辑）
 */
export async function seedLocalData(db: Db): Promise<void> {
  await db.insert(userSettings).values({ userId: LOCAL_USER_ID }).onConflictDoNothing();

  const [settings] = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, LOCAL_USER_ID));

  const existingTasks = await db
    .select({ id: tasks.id })
    .from(tasks)
    .where(eq(tasks.userId, LOCAL_USER_ID));

  if (existingTasks.length === 0) {
    const today = getBusinessDate(
      new Date(),
      settings.timezone,
      settings.dayBoundaryTime,
    );
    await db.insert(tasks).values(
      TASK_TEMPLATES.map((template) => ({
        ...template,
        userId: LOCAL_USER_ID,
        activeWeekdays: ALL_WEEKDAYS,
        startDate: today,
      })),
    );
  }

  const existingRewards = await db
    .select({ id: rewards.id })
    .from(rewards)
    .where(eq(rewards.userId, LOCAL_USER_ID));

  if (existingRewards.length === 0) {
    await db.insert(rewards).values(
      DEMO_REWARDS.map((reward) => ({
        ...reward,
        userId: LOCAL_USER_ID,
        status: "listed" as const,
      })),
    );
  }
}
