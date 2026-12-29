import { describe, expect, it } from "vitest";
import { decideCheckin, type CheckinScoringInput } from "./scoring";

function base(overrides: Partial<CheckinScoringInput> = {}): CheckinScoringInput {
  return {
    task: { type: "boolean", direction: "earn", pointsPerHit: 1, dailyCap: 1 },
    accountDailyCap: 10,
    validTaskHitsToday: 0,
    accountEarnedToday: 0,
    hasValidCheckinToday: false,
    ...overrides,
  };
}

describe("打卡计分决策", () => {
  it("布尔型首次打卡计分", () => {
    expect(decideCheckin(base())).toEqual({ ok: true, delta: 1 });
  });

  it("布尔型重复打卡被拒绝 E02", () => {
    expect(
      decideCheckin(base({ validTaskHitsToday: 1, hasValidCheckinToday: true })),
    ).toEqual({ ok: false, code: "CHECKIN_DUPLICATE" });
  });

  it("计数型累加计分，达到任务上限后拒绝 E03", () => {
    const countTask = base({
      task: { type: "count", direction: "earn", pointsPerHit: 1, dailyCap: 2 },
      validTaskHitsToday: 1,
    });
    expect(decideCheckin(countTask)).toEqual({ ok: true, delta: 1 });
    expect(
      decideCheckin(
        base({
          task: { type: "count", direction: "earn", pointsPerHit: 1, dailyCap: 2 },
          validTaskHitsToday: 2,
        }),
      ),
    ).toEqual({ ok: false, code: "DAILY_LIMIT_EXCEEDED" });
  });

  it("全账户日上限不足一次计分时整次拒绝，不拆分发分", () => {
    expect(
      decideCheckin(
        base({
          accountDailyCap: 10,
          accountEarnedToday: 9,
          task: { type: "boolean", direction: "earn", pointsPerHit: 2, dailyCap: 1 },
        }),
      ),
    ).toEqual({ ok: false, code: "DAILY_LIMIT_EXCEEDED" });
    expect(
      decideCheckin(
        base({
          accountDailyCap: 10,
          accountEarnedToday: 8,
          task: { type: "boolean", direction: "earn", pointsPerHit: 2, dailyCap: 1 },
        }),
      ),
    ).toEqual({ ok: true, delta: 2 });
  });

  it("扣分习惯产生负向 delta，且不受账户上限约束", () => {
    expect(
      decideCheckin(
        base({
          task: { type: "boolean", direction: "deduct", pointsPerHit: 3, dailyCap: 1 },
          accountEarnedToday: 10,
        }),
      ),
    ).toEqual({ ok: true, delta: -3 });
  });

  it("时长/数值型按次数累计计分", () => {
    expect(
      decideCheckin(
        base({
          task: { type: "duration", direction: "earn", pointsPerHit: 2, dailyCap: 2 },
          validTaskHitsToday: 1,
        }),
      ),
    ).toEqual({ ok: true, delta: 2 });
  });
});
