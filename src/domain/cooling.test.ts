import { describe, expect, it } from "vitest";
import {
  canCancelOrder,
  computeCoolingExpiresAt,
  shouldCompleteOnSettle,
} from "./cooling";

const start = new Date("2026-12-25T04:00:00Z");

describe("24 小时冷静期", () => {
  it("到期时间 = 下单时间 + 24 小时", () => {
    const expires = computeCoolingExpiresAt(start);
    expect(expires.getTime() - start.getTime()).toBe(24 * 3_600_000);
  });

  it("冷静期内可撤销，到期时刻起不可撤销", () => {
    const order = { status: "cooling" as const, coolingExpiresAt: computeCoolingExpiresAt(start) };
    expect(canCancelOrder(order, new Date(start.getTime() + 23 * 3_600_000))).toBe(true);
    expect(canCancelOrder(order, order.coolingExpiresAt)).toBe(false);
  });

  it("已撤销或已完成的订单不可撤销", () => {
    const expires = computeCoolingExpiresAt(start);
    expect(canCancelOrder({ status: "revoked", coolingExpiresAt: expires }, start)).toBe(false);
    expect(canCancelOrder({ status: "completed", coolingExpiresAt: expires }, start)).toBe(false);
  });

  it("惰性结算只把到期的 cooling 订单转完成", () => {
    const expires = computeCoolingExpiresAt(start);
    const order = { status: "cooling" as const, coolingExpiresAt: expires };
    expect(shouldCompleteOnSettle(order, new Date(expires.getTime() - 1))).toBe(false);
    expect(shouldCompleteOnSettle(order, expires)).toBe(true);
    expect(
      shouldCompleteOnSettle({ status: "revoked", coolingExpiresAt: expires }, expires),
    ).toBe(false);
  });
});
