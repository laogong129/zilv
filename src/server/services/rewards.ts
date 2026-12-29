import { and, asc, eq } from "drizzle-orm";
import { DAILY_OUTPUT_ESTIMATE } from "@/domain";
import { getDb } from "@/server/db";
import { rewards } from "@/server/db/schema";

export interface RewardView {
  id: string;
  name: string;
  description: string | null;
  image: string | null;
  price: number;
  /** 按日均 5 分估算的所需天数（仅提示） */
  daysHint: number;
}

export async function listListedRewards(userId: string): Promise<RewardView[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(rewards)
    .where(and(eq(rewards.userId, userId), eq(rewards.status, "listed")))
    .orderBy(asc(rewards.price));

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    image: row.image,
    price: row.price,
    daysHint: Math.max(1, Math.ceil(row.price / DAILY_OUTPUT_ESTIMATE)),
  }));
}
