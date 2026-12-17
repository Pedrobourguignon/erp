import {
  calculateCashbackEarned,
  cashbackDates,
  maxCashbackRedemption,
} from '@erp/validators';
import { describe, expect, it } from 'vitest';

describe('calculateCashbackEarned', () => {
  it('aplica a porcentagem em centavos inteiros', () => {
    expect(calculateCashbackEarned(100, { percentage: 5, minPurchaseAmount: 0 })).toBe(5);
    expect(calculateCashbackEarned(299.8, { percentage: 2.5, minPurchaseAmount: 0 })).toBe(7.5);
    expect(calculateCashbackEarned(0.1, { percentage: 5, minPurchaseAmount: 0 })).toBe(0.01);
  });

  it('não gera nada abaixo da compra mínima, e gera no valor exato dela', () => {
    expect(calculateCashbackEarned(49.99, { percentage: 10, minPurchaseAmount: 50 })).toBe(0);
    expect(calculateCashbackEarned(50, { percentage: 10, minPurchaseAmount: 50 })).toBe(5);
    expect(calculateCashbackEarned(0, { percentage: 10, minPurchaseAmount: 0 })).toBe(0);
  });
});

describe('maxCashbackRedemption', () => {
  it('deixa sempre o mínimo a pagar: compra de 100 com 100 de saldo usa só 50', () => {
    expect(maxCashbackRedemption({ balance: 100, productsTotal: 100, minPayableAmount: 50 })).toBe(50);
  });

  it('usa o saldo inteiro quando a compra comporta', () => {
    expect(maxCashbackRedemption({ balance: 10, productsTotal: 100, minPayableAmount: 50 })).toBe(10);
  });

  it('não permite resgate em compra menor que o mínimo a pagar', () => {
    expect(maxCashbackRedemption({ balance: 30, productsTotal: 40, minPayableAmount: 50 })).toBe(0);
  });

  it('respeita o teto em porcentagem, o que for menor', () => {
    expect(
      maxCashbackRedemption({
        balance: 100, productsTotal: 100, minPayableAmount: 10, maxRedeemPercentage: 30,
      }),
    ).toBe(30);
  });
});

describe('cashbackDates', () => {
  it('libera no dia seguinte ao fim do prazo de devolução e conta a validade dali', () => {
    expect(cashbackDates('2026-12-01', { releaseDays: 7, validityDays: 30 })).toEqual({
      availableOn: '2026-12-09',
      expiresOn: '2027-01-08',
    });
  });

  it('sem prazo de devolução, libera no mesmo dia', () => {
    expect(cashbackDates('2026-12-16', { releaseDays: 0, validityDays: 30 })).toEqual({
      availableOn: '2026-12-16',
      expiresOn: '2027-01-15',
    });
  });
});
