import { describe, it, expect } from 'vitest';

import { EDITOR_ZOOMS, SAMPLE_LABEL_VARIABLES, sampleLabelVariables, describeLabelPaper, editorZoomFor, fitScale, itemLabelVariables, PX_PER_MM } from './label-sample';

describe('SAMPLE_LABEL_VARIABLES', () => {
  it('has an example for every variable', () => {
    expect(SAMPLE_LABEL_VARIABLES.nome).toBe('Camiseta Básica');
    expect(SAMPLE_LABEL_VARIABLES.ean).toBe('7891234567895');
  });
});

describe('describeLabelPaper', () => {
  const roll = { media: 'ROLL' as const, labelWidthMm: 40, labelHeightMm: 25, columns: 2, rows: 1, pageWidthMm: 85, pageHeightMm: 25 };

  it('describes a roll by its label and columns', () => {
    expect(describeLabelPaper(roll)).toBe('Térmica 40 × 25 mm · 2 colunas');
    expect(describeLabelPaper({ ...roll, columns: 1 })).toBe('Térmica 40 × 25 mm');
  });

  it('describes a sheet by its size and how many labels it holds', () => {
    expect(
      describeLabelPaper({ media: 'SHEET', labelWidthMm: 38.1, labelHeightMm: 21.2, columns: 5, rows: 13, pageWidthMm: 210, pageHeightMm: 297 }),
    ).toBe('Folha 210 × 297 mm · 65 por folha de 38,1 × 21,2 mm');
  });
});

describe('fitScale', () => {
  it('fits the label in the box, limited by the tighter side', () => {
    expect(fitScale(100, 50, 100 * PX_PER_MM, 100 * PX_PER_MM)).toBe(1);
  });

  it('never enlarges past the maximum', () => {
    expect(fitScale(10, 10, 1000, 1000, 2)).toBe(2);
  });
});

describe('itemLabelVariables', () => {
  it('turns a printable line of the API into the label variables', () => {
    const vars = itemLabelVariables(
      {
        key: 'p:v', productId: 'p', variantId: 'v', name: 'Camiseta', variantName: 'Azul - M', sku: 'CAM-M', ean: null,
        salePrice: 89.9, promoPrice: 79.9, categoryName: 'Roupas', brandName: 'Lu', stock: 3, templateId: 't', templateSource: 'category',
      },
      { companyName: 'Loja', todayKey: '2026-12-05' },
    );
    expect(vars).toMatchObject({ nome: 'Camiseta', variacao: 'Azul - M', sku: 'CAM-M', ean: '', categoria: 'Roupas', marca: 'Lu', empresa: 'Loja' });
    expect(vars.preco.replace(/\s/g, ' ')).toBe('R$ 79,90');
  });
});

describe('sampleLabelVariables', () => {
  it('splits the sample price in the installments of the template being edited', () => {
    const vars = sampleLabelVariables({ installments: 10, minInstallmentCents: 0 });
    expect(vars.parcelado.replace(/\s/g, ' ')).toBe('10x de R$ 6,99');
    expect(vars.nome).toBe(SAMPLE_LABEL_VARIABLES.nome);
  });

  it('agrees with the examples of the variable list at 3x', () => {
    const vars = sampleLabelVariables({ installments: 3, minInstallmentCents: 0 });
    expect(vars.parcelado.replace(/\s/g, ' ')).toBe(SAMPLE_LABEL_VARIABLES.parcelado);
  });
});

describe('editorZoomFor', () => {
  it('opens a small label big, and a large one so it still fits', () => {
    expect(editorZoomFor(33, 22)).toBe(4);
    expect(editorZoomFor(50, 30)).toBe(2);
    expect(editorZoomFor(100, 50)).toBe(1);
  });

  it('never goes below the smallest zoom', () => {
    expect(editorZoomFor(400, 400)).toBe(EDITOR_ZOOMS[0]);
  });
});
