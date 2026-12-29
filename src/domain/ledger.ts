export interface BalanceState {
  available: number;
  debt: number;
}

export interface LedgerPlan extends BalanceState {
  delta: number;
  /** 冲抵待归还的额度（仅正向 delta 可能大于 0） */
  absorbedAmount: number;
  /** 实际进入可用积分的额度 */
  creditedAmount: number;
}

export class LedgerRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LedgerRuleError";
  }
}

function assertState(state: BalanceState): void {
  if (
    !Number.isInteger(state.available) ||
    !Number.isInteger(state.debt) ||
    state.debt < 0
  ) {
    throw new LedgerRuleError("INVALID_BALANCE");
  }
}

/**
 * 计算一笔流水对双数值的影响（纯函数）。
 * - 正向 delta：先冲抵待归还，剩余进入可用积分。
 * - 负向 delta：直接从可用积分扣减，允许扣为负数（扣分类习惯）。
 */
export function planLedgerEntry(state: BalanceState, delta: number): LedgerPlan {
  if (!Number.isInteger(delta) || delta === 0) {
    throw new LedgerRuleError("INVALID_DELTA");
  }
  assertState(state);

  if (delta > 0) {
    const absorbedAmount = Math.min(state.debt, delta);
    const creditedAmount = delta - absorbedAmount;
    return {
      delta,
      absorbedAmount,
      creditedAmount,
      available: state.available + creditedAmount,
      debt: state.debt - absorbedAmount,
    };
  }

  return {
    delta,
    absorbedAmount: 0,
    creditedAmount: 0,
    available: state.available + delta,
    debt: state.debt,
  };
}

export function buildAbsorbNote(plan: LedgerPlan): string {
  if (plan.delta <= 0) return "";
  return `冲抵 ${plan.absorbedAmount} / 入账 ${plan.creditedAmount}`;
}

/** I1：Σdelta = available − debt，待归还额度非负（可用积分允许为负） */
export function isLedgerInvariantHeld(sumDelta: number, state: BalanceState): boolean {
  return sumDelta === state.available - state.debt && state.debt >= 0;
}

/** I4：正向 delta 时 冲抵额 + 入账额 = delta */
export function isSplitInvariantHeld(plan: LedgerPlan): boolean {
  if (plan.delta > 0) {
    return plan.absorbedAmount + plan.creditedAmount === plan.delta;
  }
  return plan.absorbedAmount === 0 && plan.creditedAmount === 0;
}
