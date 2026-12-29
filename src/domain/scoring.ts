import type { TaskDirection, TaskType } from "./constants";

export interface CheckinScoringInput {
  task: {
    type: TaskType;
    direction: TaskDirection;
    pointsPerHit: number;
    /** 该任务每日最多计分次数 */
    dailyCap: number;
  };
  accountDailyCap: number;
  /** 今日该任务已有效的打卡次数 */
  validTaskHitsToday: number;
  /** 今日全账户 task_earn 合计 */
  accountEarnedToday: number;
  /** 今日该任务是否已有有效打卡（布尔型用） */
  hasValidCheckinToday: boolean;
}

export type CheckinScoringDecision =
  | { ok: true; delta: number }
  | { ok: false; code: "CHECKIN_DUPLICATE" | "DAILY_LIMIT_EXCEEDED" };

/**
 * 打卡计分决策（纯函数）。
 * - 加分习惯：受账户每日上限约束，上限不足一次计分时整次拒绝。
 * - 扣分习惯：不受账户上限约束，直接产生负向 delta（可用积分可为负）。
 */
export function decideCheckin(input: CheckinScoringInput): CheckinScoringDecision {
  const { task } = input;

  if (task.type === "boolean" && input.hasValidCheckinToday) {
    return { ok: false, code: "CHECKIN_DUPLICATE" };
  }
  if (input.validTaskHitsToday >= task.dailyCap) {
    return { ok: false, code: "DAILY_LIMIT_EXCEEDED" };
  }

  if (task.direction === "deduct") {
    return { ok: true, delta: -task.pointsPerHit };
  }

  const remainingAccount = input.accountDailyCap - input.accountEarnedToday;
  if (remainingAccount < task.pointsPerHit) {
    return { ok: false, code: "DAILY_LIMIT_EXCEEDED" };
  }

  return { ok: true, delta: task.pointsPerHit };
}
