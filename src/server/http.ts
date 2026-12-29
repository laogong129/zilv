import { connection } from "next/server";
import { ZodError } from "zod";
import { AppError, ERROR_DEFS, type ErrorCode } from "@/shared/errors";

export function ok<T>(data: T, status = 200): Response {
  return Response.json({ data, error: null }, { status });
}

export function fail(code: ErrorCode, message?: string): Response {
  const def = ERROR_DEFS[code];
  return Response.json(
    { data: null, error: { code: def.code, name: def.name, message: message ?? def.message } },
    { status: def.status },
  );
}

/**
 * 路由处理统一包装：
 * - await connection() 让路由在请求期动态执行，避免构建期预渲染时访问数据库
 * - 统一响应 { data, error } 与错误码映射
 */
export async function handleRoute(fn: () => Promise<unknown>): Promise<Response> {
  // 不能把 connection() 放进 try/catch：构建期预渲染时它需要以拒绝信号交还给框架
  await connection();

  try {
    const data = await fn();
    if (data instanceof Response) return data;
    return ok(data);
  } catch (error) {
    if (error instanceof AppError) return fail(error.code, error.message);
    if (error instanceof ZodError) {
      return fail("E14", error.issues[0]?.message ?? ERROR_DEFS.E14.message);
    }
    console.error("[api] unhandled error:", error);
    return fail("E99");
  }
}

export async function readJson<T>(
  request: Request,
  parser: { parse: (input: unknown) => T },
): Promise<T> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new AppError("E14", "请求体不是合法的 JSON");
  }
  return parser.parse(body);
}

export function requireIdempotencyKey(request: Request): string {
  const key = request.headers.get("idempotency-key")?.trim();
  if (!key || key.length < 8 || key.length > 128) {
    throw new AppError("E14", "缺少 Idempotency-Key 请求头");
  }
  return key;
}
