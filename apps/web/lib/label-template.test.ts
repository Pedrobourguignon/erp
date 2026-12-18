import {
  LABEL_PRESETS,
  barcodeSymbology,
  buildLabelVariables,
  installmentPlan,
  interpolateLabelText,
  labelSlots,
  labelTemplateSchema,
  paginateLabels,
  rollPageWidth,
  starterLabelElements,
  type LabelTemplateInput,
} from '@erp/validators';
import { describe, it, expect } from 'vitest';

/**
 * O modelo de etiqueta é validado pelo mesmo schema na tela e na API, e a grade
 * (onde cada etiqueta cai na folha ou no rolo) é calculada por uma função só —
 * a prévia na tela e o papel impresso não podem discordar.
 */

function pimaco65(overrides: Partial<LabelTemplateInput> = {}): LabelTemplateInput {
  return {
    name: 'Gôndola A4',
    media: 'SHEET',
    pageWidthMm: 210,
    pageHeightMm: 297,
    labelWidthMm: 38.1,
    labelHeightMm: 21.2,
    columns: 5,
    rows: 13,
    marginTopMm: 10.7,
    marginLeftMm: 4.65,
    gapXMm: 2.5,
    gapYMm: 0,
    elements: [
      { id: 'a', type: 'text', x: 1, y: 1, w: 36, h: 6, content: '{{nome}}', fontSize: 7, bold: true, align: 'left' },
      { id: 'b', type: 'barcode', x: 1, y: 8, w: 36, h: 12, source: 'ean', showText: true },
    ],
    ...overrides,
  };
}

describe('labelTemplateSchema', () => {
  it('accepts a sheet whose grid fits the page', () => {
    expect(labelTemplateSchema.safeParse(pimaco65()).success).toBe(true);
  });

  it('refuses a grid wider than the page, in pt-BR', () => {
    const result = labelTemplateSchema.safeParse(pimaco65({ columns: 6 }));
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe(
      'As 6 colunas ocupam 245,75 mm e a folha tem 210 mm de largura',
    );
  });

  it('refuses a grid taller than the page', () => {
    const result = labelTemplateSchema.safeParse(pimaco65({ rows: 14 }));
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toMatch(/14 linhas ocupam .* e a folha tem 297 mm de altura/);
  });

  it('refuses an element that leaves the label', () => {
    const template = pimaco65();
    template.elements[1] = { ...template.elements[1], y: 15 } as LabelTemplateInput['elements'][number];
    const result = labelTemplateSchema.safeParse(template);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe('Um elemento passa da borda da etiqueta (38,1 × 21,2 mm)');
  });

  it('refuses an unknown variable, naming it', () => {
    const template = pimaco65();
    template.elements[0] = { ...template.elements[0], content: 'Por {{precoo}}' } as LabelTemplateInput['elements'][number];
    const result = labelTemplateSchema.safeParse(template);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe('Variável desconhecida: {{precoo}}');
  });

  it('refuses a template without a name', () => {
    const result = labelTemplateSchema.safeParse(pimaco65({ name: '  ' }));
    expect(result.error?.issues[0].message).toBe('Informe o nome do modelo');
  });

  it.each(LABEL_PRESETS.map((p) => [p.name, p] as const))('preset "%s" is valid', (_name, preset) => {
    const elements = starterLabelElements(preset.layout.labelWidthMm, preset.layout.labelHeightMm);
    const result = labelTemplateSchema.safeParse({ name: preset.name, ...preset.layout, elements });
    expect(result.error?.issues ?? []).toEqual([]);
  });
});

describe('tag preset', () => {
  it('50 × 75 mm in 2 columns is a 105 mm roll with the labels side by side, no gap', () => {
    const layout = LABEL_PRESETS.find((p) => p.id === 'roll-50x75-2')?.layout;
    expect(layout).toMatchObject({ media: 'ROLL', labelWidthMm: 50, labelHeightMm: 75, columns: 2, gapXMm: 0, marginLeftMm: 2.5, pageWidthMm: 105, pageHeightMm: 75 });
  });
});

describe('rollPageWidth', () => {
  it('is the labels plus the gaps plus both side margins', () => {
    expect(rollPageWidth({ labelWidthMm: 33, columns: 3, gapXMm: 2, marginLeftMm: 1.5 })).toBe(106);
  });
});

describe('labelSlots', () => {
  it('lists every position of the sheet, row by row', () => {
    const slots = labelSlots(pimaco65());
    expect(slots).toHaveLength(65);
    expect(slots[0]).toEqual({ x: 4.65, y: 10.7 });
    expect(slots[1]).toEqual({ x: 45.25, y: 10.7 });
    expect(slots[5]).toEqual({ x: 4.65, y: 31.9 });
  });
});

describe('paginateLabels', () => {
  it('fills the pages in order', () => {
    expect(paginateLabels(7, 3, 0)).toEqual([[0, 1, 2], [0, 1, 2], [0]]);
  });

  it('skips the positions already used on the first sheet', () => {
    // A folha já perdeu 2 etiquetas: a primeira impressa cai na 3ª posição.
    expect(paginateLabels(4, 3, 2)).toEqual([[2], [0, 1, 2]]);
  });

  it('prints nothing for zero labels', () => {
    expect(paginateLabels(0, 3, 0)).toEqual([]);
  });
});

describe('interpolateLabelText', () => {
  const vars = buildLabelVariables(
    {
      name: 'Camiseta Básica',
      sku: 'CAM-001',
      ean: '7891234567895',
      salePrice: 89.9,
      promoPrice: 69.9,
      categoryName: 'Roupas',
      brandName: null,
      variantName: 'Azul - M',
    },
    { companyName: 'Loja Centro', todayKey: '2026-12-05' },
  );

  it('fills the variables with the product, price in reais', () => {
    expect(interpolateLabelText('{{nome}} ({{variacao}})', vars)).toBe('Camiseta Básica (Azul - M)');
    expect(interpolateLabelText('{{preco}}', vars).replace(/\s/g, ' ')).toBe('R$ 69,90');
    expect(interpolateLabelText('De {{precoDe}}', vars).replace(/\s/g, ' ')).toBe('De R$ 89,90');
  });

  it('formats the date as dd/mm/aaaa without shifting the day', () => {
    expect(interpolateLabelText('{{data}}', vars)).toBe('05/12/2026');
  });

  it('leaves a missing value empty, never "null"', () => {
    expect(interpolateLabelText('{{marca}}', vars)).toBe('');
  });

  it('has no "de" price when there is no promotion', () => {
    const plain = buildLabelVariables(
      { name: 'X', sku: 'X', ean: null, salePrice: 10, promoPrice: null, categoryName: null, brandName: null, variantName: null },
      { companyName: 'Loja', todayKey: '2026-12-05' },
    );
    expect(plain.precoDe).toBe('');
    expect(plain.preco.replace(/\s/g, ' ')).toBe('R$ 10,00');
  });
});

describe('preço parcelado', () => {
  const product = (salePrice: number, promoPrice: number | null = null) => ({
    name: 'X', sku: 'X', ean: null, salePrice, promoPrice, categoryName: null, brandName: null, variantName: null,
  });
  const ctx = { companyName: 'Loja', todayKey: '2026-12-05' };
  const plain = (v: string) => v.replace(/\s/g, ' ');

  it('divides the price the label shows in the template installments', () => {
    const vars = buildLabelVariables(product(69.9), ctx, { installments: 3, minInstallmentCents: 0 });
    expect(plain(vars.parcelado)).toBe('3x de R$ 23,30');
    expect(vars.parcelas).toBe('3');
    expect(plain(vars.parcela)).toBe('R$ 23,30');
  });

  it('uses the promotional price when there is one', () => {
    const vars = buildLabelVariables(product(89.9, 69.9), ctx, { installments: 2, minInstallmentCents: 0 });
    expect(plain(vars.parcelado)).toBe('2x de R$ 34,95');
  });

  it('rounds the installment to the nearest cent', () => {
    expect(installmentPlan(2990, { installments: 3, minInstallmentCents: 0 })).toEqual({ count: 3, valueCents: 997 });
  });

  it('a minimum installment lowers the number of installments', () => {
    // R$ 24,90 com parcela mínima de R$ 10: 2x de R$ 12,45, não 3x de R$ 8,30.
    expect(installmentPlan(2490, { installments: 3, minInstallmentCents: 1000 })).toEqual({ count: 2, valueCents: 1245 });
  });

  it('no installments when they would be a single one: the text prints nothing', () => {
    expect(installmentPlan(1500, { installments: 3, minInstallmentCents: 1000 })).toBeNull();
    const vars = buildLabelVariables(product(15), ctx, { installments: 3, minInstallmentCents: 1000 });
    expect(vars.parcelado).toBe('');
    expect(vars.parcela).toBe('');
    expect(vars.parcelas).toBe('');
  });

  it('without the configuration (or 1x) there are no installments', () => {
    expect(buildLabelVariables(product(69.9), ctx).parcelado).toBe('');
    expect(buildLabelVariables(product(69.9), ctx, { installments: 1, minInstallmentCents: 0 }).parcelado).toBe('');
  });

  it('the template keeps 1 to 24 installments and a minimum that is not negative', () => {
    expect(labelTemplateSchema.safeParse(pimaco65({ installments: 25 })).error?.issues[0].message).toBe('Parcele em no máximo 24 vezes');
    expect(labelTemplateSchema.safeParse(pimaco65({ minInstallmentCents: -1 })).success).toBe(false);
    const parsed = labelTemplateSchema.parse(pimaco65());
    expect(parsed.installments).toBe(3);
    expect(parsed.minInstallmentCents).toBe(0);
  });
});

describe('barcodeSymbology', () => {
  it.each([
    ['7891234567895', 'ean13'],
    ['96385074', 'ean8'],
    ['CAM-001', 'code128'],
    ['789123456789', 'code128'],
  ])('%s → %s', (value, expected) => {
    expect(barcodeSymbology(value)).toBe(expected);
  });

  it('refuses a code outside printable ASCII — scanners misread it', () => {
    expect(barcodeSymbology('Calça-ç')).toBeNull();
  });

  it('has nothing to encode for an empty value', () => {
    expect(barcodeSymbology('')).toBeNull();
    expect(barcodeSymbology(null)).toBeNull();
  });
});
