import type { CashbackSettings } from '@erp/shared-types';
import { describe, expect, it } from 'vitest';

import {
  cashbackIssue,
  cashbackSettingsSchema,
  creditDeadline,
  formatStoreDay,
  parseDecimal,
  settingsExample,
  signedAmount,
  toSettingsPayload,
  toSettingsValues,
  totalAfterCashback,
  type CashbackSettingsValues,
} from './cashback';

const settings: CashbackSettings = {
  configured: true, isActive: true, percentage: 5, releaseDays: 7, validityDays: 30,
  minPurchaseAmount: 0, minPayableAmount: 50, maxRedeemPercentage: null,
};
const values = (change: Partial<CashbackSettingsValues> = {}) => ({ ...toSettingsValues(settings), ...change });
const issues = (change: Partial<CashbackSettingsValues>) => {
  const result = cashbackSettingsSchema.safeParse(values(change));
  return result.success ? {} : Object.fromEntries(result.error.issues.map((i) => [i.path[0], i.message]));
};

describe('store days', () => {
  it('shows the last day of the credit, whatever the reader timezone', () => {
    expect(formatStoreDay('2027-01-24T02:59:59.999Z')).toBe('23/01/2027');
    expect(formatStoreDay('2026-12-25T03:00:00.000Z')).toBe('25/12/2026');
    expect(formatStoreDay(null)).toBe('');
  });
});

describe('redeeming', () => {
  it('takes the cashback out of the total, in cents and never below zero', () => {
    expect(totalAfterCashback(100.1, 33.4)).toBe(66.7);
    expect(totalAfterCashback(10, 30)).toBe(0);
    expect(totalAfterCashback(10, undefined)).toBe(10);
  });

  it('explains why a value does not fit', () => {
    expect(cashbackIssue(10, 10)).toBeNull();
    expect(cashbackIssue(0, 0)).toBeNull();
    expect(cashbackIssue(10.01, 10)).toMatch(/até R\$\s10,00/);
    expect(cashbackIssue(5, 0)).toMatch(/não aceita cashback/);
  });
});

describe('statement', () => {
  const entry = {
    type: 'EARNED' as const, amount: 5, creditLeft: 5,
    availableAt: '2026-12-25T03:00:00.000Z', expiresAt: '2027-01-24T02:59:59.999Z',
  };

  it('signs what came in and what went out', () => {
    expect(signedAmount(entry)).toBe(5);
    expect(signedAmount({ type: 'RESTORED', amount: 5 })).toBe(5);
    expect(signedAmount({ type: 'REDEEMED', amount: 5 })).toBe(-5);
    expect(signedAmount({ type: 'REVOKED', amount: 5 })).toBe(-5);
  });

  it('tells when the credit is released, ends, or ended unused', () => {
    expect(creditDeadline(entry, new Date('2026-12-20T12:00:00Z'))).toBe('Libera em 25/12/2026, vale até 23/01/2027');
    expect(creditDeadline(entry, new Date('2027-01-24T02:00:00Z'))).toBe('Vale até 23/01/2027');
    expect(creditDeadline(entry, new Date('2027-01-24T04:00:00Z'))).toMatch(/Venceu em 23\/01\/2027 com R\$\s5,00 sem uso/);
    expect(creditDeadline({ ...entry, creditLeft: 0 }, new Date('2027-02-01T00:00:00Z'))).toBe('Venceu em 23/01/2027');
    expect(creditDeadline({ ...entry, type: 'REDEEMED' })).toBe('');
  });
});

describe('settings form', () => {
  it('reads comma and point, and nothing else', () => {
    expect(parseDecimal('2,5')).toBe(2.5);
    expect(parseDecimal(' 2.5 ')).toBe(2.5);
    expect(parseDecimal('1.000,5')).toBeNaN();
    expect(parseDecimal('5%')).toBeNaN();
    expect(parseDecimal('1e3')).toBeNaN();
  });

  it.each([
    [{ percentage: '' }, 'percentage', /Informe a porcentagem/],
    [{ percentage: '0' }, 'percentage', /maior que zero/],
    [{ percentage: '-5' }, 'percentage', /maior que zero/],
    [{ percentage: '100,01' }, 'percentage', /passar de 100%/],
    [{ percentage: '2,555' }, 'percentage', /2 casas/],
    [{ percentage: 'abc' }, 'percentage', /só números/],
    [{ releaseDays: '' }, 'releaseDays', /Informe o prazo/],
    [{ releaseDays: '-1' }, 'releaseDays', /negativo/],
    [{ releaseDays: '1,5' }, 'releaseDays', /inteiro/],
    [{ releaseDays: '366' }, 'releaseDays', /até 365/],
    [{ validityDays: '0' }, 'validityDays', /pelo menos 1 dia/],
    [{ validityDays: '99999999' }, 'validityDays', /até 3650/],
    [{ minPayableAmount: 0 }, 'minPayableAmount', /maior que zero/],
    [{ minPurchaseAmount: 99999999999 }, 'minPurchaseAmount', /alto demais/],
    [{ limitRedeem: true, maxRedeemPercentage: '' }, 'maxRedeemPercentage', /desmarque/],
    [{ limitRedeem: true, maxRedeemPercentage: '101' }, 'maxRedeemPercentage', /100%/],
  ])('refuses %o', (change, field, message) => {
    expect(issues(change)[field]).toMatch(message);
  });

  it('ignores the limit field while the option is off', () => {
    expect(issues({ limitRedeem: false, maxRedeemPercentage: 'abc' })).toEqual({});
  });

  it('round-trips what the API sends', () => {
    expect({ configured: true, ...toSettingsPayload(toSettingsValues(settings)) }).toEqual(settings);
    expect(toSettingsPayload(values({ percentage: '2,5', limitRedeem: true, maxRedeemPercentage: '30' })))
      .toMatchObject({ percentage: 2.5, maxRedeemPercentage: 30 });
  });

  it('shows an example with the dates of the API, and none while something is wrong', () => {
    const example = settingsExample(values(), '2026-12-16');
    expect(example?.earning).toMatch(/R\$\s100,00 feita hoje gera R\$\s5,00, liberado em 24\/12\/2026 e válido até 23\/01\/2027/);
    expect(example?.redemption).toMatch(/pelo menos R\$\s50,00/);
    expect(settingsExample(values({ releaseDays: '0' }), '2026-12-16')?.earning).toMatch(/liberado na hora/);
    expect(settingsExample(values({ percentage: '' }))).toBeNull();
  });

  it('uses the minimum purchase in the example when R$ 100 would earn nothing', () => {
    expect(settingsExample(values({ minPurchaseAmount: 200 }), '2026-12-16')?.earning)
      .toMatch(/R\$\s200,00 feita hoje gera R\$\s10,00/);
  });
});
