import { eq } from "drizzle-orm";
import { getDb, type Tx } from "@/server/db";
import { idempotencyKeys } from "@/server/db/schema";
import { AppError } from "@/shared/errors";

/**
 * 幂等执行写操作：
 * 幂等键与业务写入在同一事务内；重复键直接返回首次响应快照。
 * 业务失败时事务回滚，不缓存失败结果，允许用同一键重试。
 */
export async function runIdempotent<T>(params: {
  key: string;
  userId: string;
  endpoint: string;
  execute: (tx: Tx) => Promise<T>;
}): Promise<T> {
  const db = await getDb();
  return db.transaction(async (tx) => {
    const inserted = await tx
      .insert(idempotencyKeys)
      .values({
        key: params.key,
        userId: params.userId,
        endpoint: params.endpoint,
      })
      .onConflictDoNothing()
      .returning({ key: idempotencyKeys.key });

    if (inserted.length === 0) {
      const [existing] = await tx
        .select()
        .from(idempotencyKeys)
        .where(eq(idempotencyKeys.key, params.key));
      if (
        !existing ||
        existing.userId !== params.userId ||
        existing.endpoint !== params.endpoint
      ) {
        throw new AppError("E01");
      }
      return existing.responseSnapshot as T;
    }

    const result = await params.execute(tx);
    await tx
      .update(idempotencyKeys)
      .set({ responseSnapshot: result })
      .where(eq(idempotencyKeys.key, params.key));
    return result;
  });
}
