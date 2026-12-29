import { describe, expect, it } from "vitest";
import {
  buildAbsorbNote,
  isLedgerInvariantHeld,
  isSplitInvariantHeld,
  LedgerRuleError,
  planLedgerEntry,
} from "./ledger";

describe("ledger.apply 双数值纯函数", () => {
  it("无欠款时正向得分全部入账", () => {
    expect(planLedgerEntry({ available: 3, debt: 0 }, 2)).toEqual({
      delta: 2,
      absorbedAmount: 0,
      creditedAmount: 2,
      available: 5,
      debt: 0,
    });
  });

  it("有待归还时先冲抵，剩余才入可用积分", () => {
    expect(planLedgerEntry({ available: 0, debt: 2 }, 2)).toEqual({
      delta: 2,
      absorbedAmount: 2,
      creditedAmount: 0,
      available: 0,
      debt: 0,
    });
    expect(planLedgerEntry({ available: 1, debt: 2 }, 5)).toEqual({
      delta: 5,
      absorbedAmount: 2,
      creditedAmount: 3,
      available: 4,
      debt: 0,
    });
  });

  it("扣分/撤销后余额不足时允许为负，不转待归还", () => {
    expect(planLedgerEntry({ available: 1, debt: 0 }, -3)).toEqual({
      delta: -3,
      absorbedAmount: 0,
      creditedAmount: 0,
      available: -2,
      debt: 0,
    });
    expect(planLedgerEntry({ available: 0, debt: 0 }, -2)).toEqual({
      delta: -2,
      absorbedAmount: 0,
      creditedAmount: 0,
      available: -2,
      debt: 0,
    });
  });

  it("正常兑换扣分", () => {
    expect(planLedgerEntry({ available: 10, debt: 0 }, -3)).toEqual({
      delta: -3,
      absorbedAmount: 0,
      creditedAmount: 0,
      available: 7,
      debt: 0,
    });
  });

  it("禁止零值或非整数 delta、非法余额", () => {
    expect(() => planLedgerEntry({ available: 1, debt: 0 }, 0)).toThrow(LedgerRuleError);
    expect(() => planLedgerEntry({ available: 1, debt: 0 }, 1.5)).toThrow(LedgerRuleError);
    expect(() => planLedgerEntry({ available: 1.5, debt: 0 }, 1)).toThrow(LedgerRuleError);
    expect(() => planLedgerEntry({ available: 0, debt: -1 }, 1)).toThrow(LedgerRuleError);
  });

  it("文档示例：扣成负分 → 再得分回到 0 且不冲抵", () => {
    // 先攒到余额 3
    let state = { available: 0, debt: 0 };
    let sumDelta = 0;
    let plan = planLedgerEntry(state, 3);
    state = { available: plan.available, debt: plan.debt };
    sumDelta += plan.delta;
    expect(state).toEqual({ available: 3, debt: 0 });

    // 兑换 -3
    plan = planLedgerEntry(state, -3);
    state = { available: plan.available, debt: plan.debt };
    sumDelta += plan.delta;
    expect(state).toEqual({ available: 0, debt: 0 });
    expect(isLedgerInvariantHeld(sumDelta, state)).toBe(true);

    // 扣分 -2 → 直接变负，不产生待归还
    plan = planLedgerEntry(state, -2);
    state = { available: plan.available, debt: plan.debt };
    sumDelta += plan.delta;
    expect(state).toEqual({ available: -2, debt: 0 });
    expect(sumDelta).toBe(-2);
    expect(isLedgerInvariantHeld(sumDelta, state)).toBe(true);

    // 再打卡 +2：全部入账，回到 0
    plan = planLedgerEntry(state, 2);
    state = { available: plan.available, debt: plan.debt };
    sumDelta += plan.delta;
    expect(plan.absorbedAmount).toBe(0);
    expect(plan.creditedAmount).toBe(2);
    expect(buildAbsorbNote(plan)).toBe("冲抵 0 / 入账 2");
    expect(state).toEqual({ available: 0, debt: 0 });
    expect(isLedgerInvariantHeld(sumDelta, state)).toBe(true);
  });
});

describe("有待归还时冲抵来自历史欠款", () => {
  it("正向得分先冲抵 debt", () => {
    const plan = planLedgerEntry({ available: -1, debt: 3 }, 4);
    expect(plan.absorbedAmount).toBe(3);
    expect(plan.creditedAmount).toBe(1);
    expect({ available: plan.available, debt: plan.debt }).toEqual({
      available: 0,
      debt: 0,
    });
  });
});

describe("随机操作序列恒等式（1000 步）", () => {
  function mulberry32(seed: number) {
    let a = seed;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  it("任意序列后 I1/I2/I4 均成立", () => {
    const rand = mulberry32(20261225);
    let state = { available: 0, debt: 0 };
    let sumDelta = 0;
    let entries = 0;

    for (let i = 0; i < 1000; i += 1) {
      const roll = rand();
      let delta: number;
      if (roll < 0.55) {
        delta = 1 + Math.floor(rand() * 2); // 打卡得分 +1/+2
      } else if (roll < 0.7) {
        delta = 3; // 返还
      } else if (roll < 0.85) {
        // 兑换：仅当待归还为 0 且余额足够
        const price = 1 + Math.floor(rand() * 4);
        if (state.debt > 0 || state.available < price) continue;
        delta = -price;
      } else {
        delta = -(1 + Math.floor(rand() * 2)); // 撤销打卡
      }

      const plan = planLedgerEntry(state, delta);
      expect(isSplitInvariantHeld(plan)).toBe(true);
      state = { available: plan.available, debt: plan.debt };
      sumDelta += plan.delta;
      entries += 1;

      expect(isLedgerInvariantHeld(sumDelta, state)).toBe(true);
      expect(Number.isInteger(state.available)).toBe(true);
      expect(state.debt).toBeGreaterThanOrEqual(0);
    }

    expect(entries).toBeGreaterThan(500);
  });
});
