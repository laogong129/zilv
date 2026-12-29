import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "./schema";
import { seedLocalData } from "./seed";

export type Db = PgliteDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

const globalForDb = globalThis as unknown as { __habitDb?: Promise<Db> };

function resolveMigrationsFolder(): string {
  return path.join(process.cwd(), "drizzle");
}

async function createDb(): Promise<Db> {
  const dataDir = process.env.PGLITE_DATA_DIR ?? path.join(process.cwd(), ".data", "pg");
  fs.mkdirSync(dataDir, { recursive: true });

  const client = new PGlite(dataDir);
  const db = drizzle(client, { schema });

  await migrate(db, { migrationsFolder: resolveMigrationsFolder() });
  await seedLocalData(db);

  return db;
}

/** 进程内单例：首次调用时启动 PGlite、执行迁移并写入本地示例数据 */
export function getDb(): Promise<Db> {
  if (!globalForDb.__habitDb) {
    globalForDb.__habitDb = createDb().catch((error: unknown) => {
      globalForDb.__habitDb = undefined;
      throw error;
    });
  }
  return globalForDb.__habitDb;
}
