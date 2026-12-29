import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

async function main(): Promise<void> {
  const dataDir = process.env.PGLITE_DATA_DIR ?? path.join(process.cwd(), ".data", "pg");
  const db = new PGlite(dataDir);
  let passed = true;

  for (const statement of [
    "UPDATE point_ledger SET note = 'tamper'",
    "DELETE FROM point_ledger",
  ]) {
    try {
      await db.query(statement);
      console.error(`FAIL: 数据库允许执行 ${statement}`);
      passed = false;
    } catch (error) {
      const message = error instanceof Error ? error.message.split("\n")[0] : String(error);
      console.log(`PASS: 已拒绝 ${statement} → ${message}`);
    }
  }

  await db.close();
  process.exit(passed ? 0 : 1);
}

void main();
