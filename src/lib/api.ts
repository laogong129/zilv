import type { ApiErrorBody } from "@/shared/errors";
import { newIdempotencyKey } from "./utils";

export class ApiClientError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(status: number, body: ApiErrorBody) {
    super(body.message);
    this.name = "ApiClientError";
    this.code = body.code;
    this.status = status;
  }
}

interface ApiEnvelope<T> {
  data: T | null;
  error: ApiErrorBody | null;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET") headers["Idempotency-Key"] = newIdempotencyKey();

  const response = await fetch(path, {
    method,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
  });

  let payload: ApiEnvelope<T> | null = null;
  try {
    payload = (await response.json()) as ApiEnvelope<T>;
  } catch {
    payload = null;
  }

  if (!response.ok || !payload || payload.error) {
    const body: ApiErrorBody =
      payload?.error ?? {
        code: "E99",
        name: "INTERNAL_ERROR",
        message: `请求失败（${response.status}）`,
      };
    throw new ApiClientError(response.status, body);
  }

  return payload.data as T;
}
