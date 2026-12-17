/**
 * As contas do cashback, usadas pela API e pelas telas: o vendedor vê quanto dá
 * para usar antes de fechar a venda, e a API recusa com a mesma conta.
 *
 * Toda a aritmética é feita em centavos inteiros.
 */

const toCents = (value: number): number => Math.round((Number(value) || 0) * 100);
const fromCents = (cents: number): number => cents / 100;

/** `percentage` (até 2 casas) de um valor em centavos. */
function percentOf(cents: number, percentage: number): number {
  return Math.round((cents * Math.round((Number(percentage) || 0) * 100)) / 10000);
}

export const CASHBACK_LIMITS = {
  percentage: { min: 0.01, max: 100 },
  releaseDays: { min: 0, max: 365 },
  validityDays: { min: 1, max: 3650 },
  /** Sem mínimo a pagar, um saldo alto deixaria a venda sair de graça. */
  minPayableAmount: { min: 0.01, max: 9999999.99 },
  minPurchaseAmount: { min: 0, max: 9999999.99 },
  maxRedeemPercentage: { min: 0.01, max: 100 },
} as const;

export interface CashbackEarningRules {
  percentage: number;
  minPurchaseAmount: number;
}

/** Quanto uma venda gera. `base`: o que foi pago pelos produtos, sem frete. */
export function calculateCashbackEarned(base: number, rules: CashbackEarningRules): number {
  const cents = toCents(base);
  if (cents <= 0 || cents < toCents(rules.minPurchaseAmount)) {return 0;}
  return fromCents(percentOf(cents, rules.percentage));
}

export interface CashbackRedemptionInput {
  /** Saldo disponível do cliente. */
  balance: number;
  /** Produtos já com os descontos, sem frete. */
  productsTotal: number;
  minPayableAmount: number;
  maxRedeemPercentage?: number | null;
}

/** O máximo de cashback que esta venda aceita; nunca negativo. */
export function maxCashbackRedemption(input: CashbackRedemptionInput): number {
  const products = toCents(input.productsTotal);
  const limits = [toCents(input.balance), products - toCents(input.minPayableAmount)];
  if (input.maxRedeemPercentage !== null && input.maxRedeemPercentage !== undefined) {
    limits.push(percentOf(products, input.maxRedeemPercentage));
  }
  return fromCents(Math.max(Math.min(...limits), 0));
}

function shiftKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

export interface CashbackDates {
  /** Primeiro dia em que o crédito pode ser usado (YYYY-MM-DD). */
  availableOn: string;
  /** Último dia em que o crédito pode ser usado (YYYY-MM-DD). */
  expiresOn: string;
}

/**
 * Datas civis do crédito de uma compra feita em `dateKey`. Com 7 dias de prazo
 * de devolução, a compra do dia 1 pode voltar até o dia 8: libera no dia 9.
 * A validade conta da liberação.
 */
export function cashbackDates(
  dateKey: string,
  rules: { releaseDays: number; validityDays: number },
): CashbackDates {
  const availableOn = shiftKey(dateKey, rules.releaseDays > 0 ? rules.releaseDays + 1 : 0);
  return { availableOn, expiresOn: shiftKey(availableOn, rules.validityDays) };
}
