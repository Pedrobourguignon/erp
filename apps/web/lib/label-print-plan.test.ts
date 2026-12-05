import { describe, it, expect } from 'vitest';

import {
  MAX_LABELS_PER_PRINT,
  buildPrintPlan,
  labelPageCss,
  type PlanTemplate,
} from './label-print-plan';

/**
 * Do que o lojista escolheu (linhas × quantidade × modelo) para as páginas que
 * vão ao papel. Cada modelo tem o seu papel, então um lote misto vira um grupo
 * de páginas por modelo, na ordem em que aparecem.
 */

const sheet: PlanTemplate = {
  id: 'a4', media: 'SHEET', pageWidthMm: 210, pageHeightMm: 297, labelWidthMm: 60, labelHeightMm: 30,
  columns: 3, rows: 2, marginTopMm: 10, marginLeftMm: 10, gapXMm: 5, gapYMm: 5,
};
const roll: PlanTemplate = {
  id: 'termica', media: 'ROLL', pageWidthMm: 85, pageHeightMm: 25, labelWidthMm: 40, labelHeightMm: 25,
  columns: 2, rows: 1, marginTopMm: 0, marginLeftMm: 1.5, gapXMm: 2, gapYMm: 0,
};
const templates = new Map([[sheet.id, sheet], [roll.id, roll]]);

function line(key: string, quantity: number, templateId: string | null) {
  return { key, quantity, templateId, data: { key } };
}

describe('buildPrintPlan', () => {
  it('repeats each line by its quantity, in order', () => {
    const plan = buildPrintPlan([line('A', 2, 'a4'), line('B', 1, 'a4')], templates, {});
    expect(plan.groups).toHaveLength(1);
    expect(plan.groups[0].pages[0].map((l) => l.data.key)).toEqual(['A', 'A', 'B']);
    expect(plan.totalLabels).toBe(3);
  });

  it('places each label on its slot of the grid', () => {
    const plan = buildPrintPlan([line('A', 4, 'a4')], templates, {});
    expect(plan.groups[0].pages[0].map((l) => l.slot)).toEqual([
      { x: 10, y: 10 }, { x: 75, y: 10 }, { x: 140, y: 10 }, { x: 10, y: 45 },
    ]);
  });

  it('opens a new sheet when the first one is full', () => {
    const plan = buildPrintPlan([line('A', 7, 'a4')], templates, {});
    expect(plan.groups[0].pages.map((p) => p.length)).toEqual([6, 1]);
    expect(plan.groups[0].sheets).toBe(2);
  });

  it('starts the first sheet at the chosen position', () => {
    const plan = buildPrintPlan([line('A', 2, 'a4')], templates, { a4: 4 });
    expect(plan.groups[0].pages[0].map((l) => l.slot)).toEqual([{ x: 75, y: 45 }, { x: 140, y: 45 }]);
  });

  it('a roll has no partially used sheet: the start position is ignored', () => {
    const plan = buildPrintPlan([line('A', 3, 'termica')], templates, { termica: 1 });
    expect(plan.groups[0].pages.map((p) => p.map((l) => l.slot.x))).toEqual([[1.5, 43.5], [1.5]]);
  });

  it('a mixed batch prints one group per template', () => {
    const plan = buildPrintPlan([line('A', 1, 'termica'), line('B', 1, 'a4'), line('C', 1, 'termica')], templates, {});
    expect(plan.groups.map((g) => [g.template.id, g.pages.flat().map((l) => l.data.key)])).toEqual([
      ['termica', ['A', 'C']],
      ['a4', ['B']],
    ]);
  });

  it('skips lines with zero labels and reports lines without a template', () => {
    const plan = buildPrintPlan([line('A', 0, 'a4'), line('B', 2, null), line('C', 1, 'sumiu')], templates, {});
    expect(plan.groups).toEqual([]);
    expect(plan.withoutTemplate).toEqual(['B', 'C']);
  });

  it('flags a batch above the limit without building the pages', () => {
    const plan = buildPrintPlan([line('A', MAX_LABELS_PER_PRINT + 1, 'a4')], templates, {});
    expect(plan.tooMany).toBe(true);
    expect(plan.groups).toEqual([]);
    expect(plan.totalLabels).toBe(MAX_LABELS_PER_PRINT + 1);
  });
});

describe('labelPageCss', () => {
  it('gives each template its own named page, cut to its paper', () => {
    const css = labelPageCss([sheet, roll]);
    expect(css).toContain('@page label-a4 { size: 210mm 297mm; margin: 0; }');
    expect(css).toContain('@page label-termica { size: 85mm 25mm; margin: 0; }');
    expect(css).toContain('.label-page-a4 { page: label-a4; width: 210mm; height: 297mm; }');
  });

  it('never lets a template id break out of the CSS', () => {
    const css = labelPageCss([{ ...sheet, id: 'x} body{display:none' }]);
    expect(css).not.toContain('}body');
    expect(css).not.toContain('display:none');
  });
});
