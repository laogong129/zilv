import { COOLING_HOURS } from "./constants";

export interface CoolingOrder {
  status: "cooling" | "completed" | "revoked";
  coolingExpiresAt: Date;
}

/** MVP 统一 24 小时冷静期 */
export function computeCoolingExpiresAt(
  now: Date,
  hours: number = COOLING_HOURS,
): Date {
  return new Date(now.getTime() + hours * 3_600_000);
}

export function canCancelOrder(order: CoolingOrder, now: Date): boolean {
  return order.status === "cooling" && now.getTime() < order.coolingExpiresAt.getTime();
}

/** 惰性结算：仅“冷静期内且已到期”的订单转为已完成 */
export function shouldCompleteOnSettle(order: CoolingOrder, now: Date): boolean {
  return order.status === "cooling" && now.getTime() >= order.coolingExpiresAt.getTime();
}
