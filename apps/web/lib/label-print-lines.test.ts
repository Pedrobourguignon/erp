import type { LabelItemResponse } from '@erp/shared-types';
import { describe, it, expect } from 'vitest';

import { AUTO_TEMPLATE, chosenTemplateId, toPlanLines, withStockQuantities } from './label-print-lines';

function item(overrides: Partial<LabelItemResponse> = {}): LabelItemResponse {
  return {
    key: 'p1', productId: 'p1', variantId: null, name: 'Brinco', variantName: null, sku: 'BR-1', ean: null,
    salePrice: 10, promoPrice: null, categoryName: 'Joias', brandName: null, stock: 4,
    templateId: 'joia', templateSource: 'category', ...overrides,
  };
}

const ctx = { companyName: 'Loja', todayKey: '2026-12-05' };

describe('chosenTemplateId', () => {
  it('uses the template the category/brand/default resolved', () => {
    expect(chosenTemplateId(item(), {}, AUTO_TEMPLATE)).toBe('joia');
  });

  it('a template forced for the whole batch wins over the resolved one', () => {
    expect(chosenTemplateId(item(), {}, 'gondola')).toBe('gondola');
  });

  it('a template chosen on the line wins over everything', () => {
    expect(chosenTemplateId(item(), { p1: 'a4' }, 'gondola')).toBe('a4');
  });
});

describe('toPlanLines', () => {
  it('pairs each line with its quantity, template and label variables', () => {
    const lines = toPlanLines([item()], { p1: 3 }, {}, AUTO_TEMPLATE, ctx);
    expect(lines).toEqual([expect.objectContaining({ key: 'p1', quantity: 3, templateId: 'joia' })]);
    expect(lines[0].data.nome).toBe('Brinco');
  });

  it('each line is split in the installments of the template it prints with', () => {
    const installmentsOf = (id: string | null) => (id === 'joia' ? { installments: 4, minInstallmentCents: 0 } : undefined);
    const lines = toPlanLines([item()], { p1: 1 }, {}, AUTO_TEMPLATE, ctx, installmentsOf);
    expect(lines[0].data.parcelas).toBe('4');
    const other = toPlanLines([item()], { p1: 1 }, { p1: 'gondola' }, AUTO_TEMPLATE, ctx, installmentsOf);
    expect(other[0].data.parcelado).toBe('');
  });

  it('a line with no quantity typed prints nothing', () => {
    expect(toPlanLines([item()], {}, {}, AUTO_TEMPLATE, ctx)[0].quantity).toBe(0);
  });
});

describe('withStockQuantities', () => {
  it('sets every quantity to the stock of its line', () => {
    expect(withStockQuantities([item(), item({ key: 'p2', stock: 0 })])).toEqual({ p1: 4, p2: 0 });
  });
});
