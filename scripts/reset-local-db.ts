import fs from "node:fs";
import path from "node:path";

const dataDir = process.env.PGLITE_DATA_DIR ?? path.join(process.cwd(), ".data", "pg");

fs.rmSync(dataDir, { recursive: true, force: true });
console.log(`已清空本地数据库目录：${dataDir}`);
console.log("下次启动应用或请求接口时会重新迁移并写入示例数据。");
