# 自律账本 · 每日计划与习惯激励网站

把自律变成**可计价、可结算、可兑现的个人行为账本**：完成行为得积分 → 积分累积 → 在自建商店兑换真实奖励。

当前为 **P1 全栈骨架**，规则依据见上级目录的 [MVP设计文档.md](../MVP设计文档.md)。

## 技术栈

- Next.js 16（App Router）+ React 19 + TypeScript
- Tailwind CSS v4 + shadcn 风格组件（`src/components/ui`）
- TanStack Query（客户端状态） + Zod（前后端共用校验）
- Drizzle ORM + PostgreSQL：本地默认使用内嵌 **PGlite**（无需安装数据库），生产切 Supabase
- Vitest 单元测试

## 快速开始

无需任何外部账号或环境变量：

```bash
npm install
npm run dev
```

打开 <http://localhost:3000>。首次启动会自动执行迁移，并写入默认设置、5 个示例任务和 3 个示例奖励。本地数据保存在 `.data/pg`（已加入 `.gitignore`）。

## 常用命令

| 命令 | 作用 |
|---|---|
| `npm run dev` | 启动开发服务器 |
| `npm run build` / `npm start` | 生产构建 / 启动 |
| `npm run lint` | ESLint 检查 |
| `npm run typecheck` | TypeScript 类型检查 |
| `npm test` | 运行 domain 规则单元测试 |
| `npm run db:reset` | 清空本地 PGlite 数据（下次启动重新迁移与写入示例数据） |
| `npm run db:verify` | 实测验证 `point_ledger` 的 UPDATE/DELETE 会被数据库拒绝 |
| `npm run db:generate` | 修改 schema 后生成新的 Drizzle 迁移 |

## 目录结构

```
src/
  domain/              纯函数规则引擎（无 IO）：日界、计分、双数值冲抵、冷静期
  server/
    db/                Drizzle schema、PGlite 单例、迁移与本地种子数据
    services/          ledger.apply 唯一入口、打卡/撤销/任务/设置/今日聚合
    http.ts            API 响应包 { data, error }、错误码映射
    idempotency.ts     Idempotency-Key 与业务同事务
  app/
    page.tsx           今日页（打卡、撤销、余额与差额）
    shop/              奖励商店（P1 只读列表）
    orders/            兑换记录（P2 占位）
    settings/          日界/上限、任务新建/编辑/归档
    api/               REST 路由
  shared/              错误码、Zod Schema、共用类型
  components/          AppShell 与基础 UI 组件
drizzle/               迁移 SQL（含 point_ledger 只追加触发器）
scripts/               本地库重置、追加写验证脚本
```

## 已完成（P1 骨架）

- 规则引擎纯函数与 24 条单元测试：日界 04:00、布尔/计数计分与日上限、冲抵与待归还、7 天撤销窗口、24h 冷静期、1000 步随机序列 I1/I4 恒等。
- 7 张业务表与迁移；`point_ledger` 数据库层只允许 INSERT（触发器实测拒绝 UPDATE/DELETE）。
- 服务端：`ledger.apply` 单一入口、用户设置行锁、幂等键 + 单事务、打卡/撤销/任务/设置/余额/流水/奖励/今日聚合 API。
- 今日页完整闭环：打卡 → 得分 → 余额与最近奖励差额 → 7 天内零摩擦撤销；支持计数累计、日上限、待归还展示。
- 设置页：日界与每日上限修改、任务新建/编辑/归档。
- 骨架验证：API 冒烟（含 20 并发同键只产生 1 笔）、浏览器端打卡/撤销/页面导航均通过。

## 下一阶段（P2）

- 奖励 CRUD 与上下架、兑换二次确认、24h 冷静期状态机、撤销返还（快照价 + 自动冲抵）、惰性结算、兑换记录页。
- P3：Supabase Auth 登录、生产 Postgres 接入、RLS/REVOKE、CSV 导出、部署 Vercel。

> 本地模式说明：当前为固定单用户（`.env.example` 中的 `LOCAL_USER_ID`），所有查询已带 `user_id` 条件，接入 Supabase Auth 后可复用。
