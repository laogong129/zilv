export const ERROR_DEFS = {
  E01: { code: "E01", name: "IDEMPOTENCY_CONFLICT", status: 409, message: "重复请求与首次请求不一致" },
  E02: { code: "E02", name: "CHECKIN_DUPLICATE", status: 409, message: "今天已经打过卡了" },
  E03: { code: "E03", name: "DAILY_LIMIT_EXCEEDED", status: 422, message: "已达到今日计分上限，明天再来" },
  E05: { code: "E05", name: "CHECKIN_WINDOW_CLOSED", status: 422, message: "已超过 7 天撤销窗口" },
  E06: { code: "E06", name: "INSUFFICIENT_POINTS", status: 422, message: "可用积分不足" },
  E07: { code: "E07", name: "DEBT_OUTSTANDING", status: 422, message: "有待归还积分时不能兑换" },
  E08: { code: "E08", name: "REWARD_UNAVAILABLE", status: 409, message: "奖励当前不可兑换" },
  E09: { code: "E09", name: "COOLING_EXPIRED", status: 422, message: "冷静期已结束，不能撤销" },
  E12: { code: "E12", name: "UNAUTHORIZED", status: 401, message: "请先登录" },
  E13: { code: "E13", name: "NOT_FOUND", status: 404, message: "记录不存在" },
  E14: { code: "E14", name: "VALIDATION_ERROR", status: 400, message: "参数不合法" },
  E99: { code: "E99", name: "INTERNAL_ERROR", status: 500, message: "服务器开小差了，请稍后重试" },
} as const;

export type ErrorCode = keyof typeof ERROR_DEFS;

export class AppError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, message?: string) {
    super(message ?? ERROR_DEFS[code].message);
    this.name = "AppError";
    this.code = code;
  }
}

export interface ApiErrorBody {
  code: ErrorCode;
  name: string;
  message: string;
}
