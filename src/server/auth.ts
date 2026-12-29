export const LOCAL_USER_ID =
  process.env.LOCAL_USER_ID ?? "00000000-0000-4000-8000-000000000001";

/**
 * P1 本地开发模式：固定单用户。
 * 接入 Supabase Auth 后，改为校验会话并返回 auth.uid()；
 * 所有服务层查询已经带 user_id 条件，可直接复用。
 */
export async function getCurrentUserId(): Promise<string> {
  return LOCAL_USER_ID;
}
