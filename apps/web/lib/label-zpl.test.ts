import type { LabelElement, LabelVariables } from '@erp/validators';
import { describe, it, expect } from 'vitest';

import { buildPrintPlan } from './label-print-plan';
import { SAMPLE_LABEL_VARIABLES } from './label-sample';
import { groupToZpl, mmToDots, zplFileName } from './label-zpl';

const vars = (over: Partial<LabelVariables> = {}): LabelVariables => ({ ...SAMPLE_LABEL_VARIABLES, ...over });

function roll(elements: LabelElement[], columns = 1) {
  return {
    id: 'rolo', name: 'Gôndola 40x25', media: 'ROLL' as const, labelWidthMm: 40, labelHeightMm: 25, columns, rows: 1,
    pageWidthMm: 3 + columns * 40 + (columns - 1) * 2, pageHeightMm: 25, marginTopMm: 0, marginLeftMm: 1.5, gapXMm: 2, gapYMm: 0,
    elements,
  };
}

function zplOf(elements: LabelElement[], data: LabelVariables[], options: Partial<Parameters<typeof groupToZpl>[1]> = {}, columns = 1) {
  const template = roll(elements, columns);
  const plan = buildPrintPlan(
    data.map((d, i) => ({ key: `l${i}`, quantity: 1, templateId: 'rolo', data: d })),
    new Map([['rolo', template]]),
    {},
  );
  return groupToZpl(plan.groups[0], { dpi: 203, offset: { x: 0, y: 0 }, ...options });
}

const text = (over: Partial<Extract<LabelElement, { type: 'text' }>> = {}): LabelElement => ({
  id: 't', type: 'text', x: 2, y: 1, w: 36, h: 6, content: '{{nome}}', fontSize: 10, bold: false, align: 'left', ...over,
});

describe('mmToDots', () => {
  it('converts at the printer resolution', () => {
    expect(mmToDots(25.4, 203)).toBe(203);
    expect(mmToDots(10, 300)).toBe(118);
  });
});

describe('groupToZpl', () => {
  it('one ^XA…^XZ per roll row, sized to the paper, in UTF-8', () => {
    const zpl = zplOf([], [vars(), vars()]);
    expect(zpl.match(/\^XA/g)).toHaveLength(2);
    expect(zpl.match(/\^XZ/g)).toHaveLength(2);
    expect(zpl).toContain('^CI28');
    expect(zpl).toContain(`^PW${mmToDots(43, 203)}`);
    expect(zpl).toContain(`^LL${mmToDots(25, 203)}`);
  });

  it('places a text at the label slot, with the font height of its points and its alignment', () => {
    const zpl = zplOf([text({ align: 'center', h: 8.5 })], [vars({ nome: 'Camiseta' })]);
    // slot x = 1,5 mm (margem) + 2 mm (elemento) = 3,5 mm
    expect(zpl).toContain(`^FO${mmToDots(3.5, 203)},${mmToDots(1, 203)}`);
    expect(zpl).toContain(`^A0N,${mmToDots(10 * 25.4 / 72, 203)}`);
    expect(zpl).toContain(`^FB${mmToDots(36, 203)},2,0,C,0`);
    expect(zpl).toContain('^FDCamiseta^FS');
  });

  it('a text uses every line that fits its height', () => {
    expect(zplOf([text({ h: 5 })], [vars()])).toContain(`^FB${mmToDots(36, 203)},1,`);
    expect(zplOf([text({ h: 13 })], [vars()])).toContain(`^FB${mmToDots(36, 203)},3,`);
  });

  it('escapes the characters that are ZPL commands', () => {
    const zpl = zplOf([text()], [vars({ nome: 'A^B~C_D' })]);
    expect(zpl).toContain('^FH_^FDA_5EB_7EC_5FD^FS');
  });

  it('a text whose variables are all empty prints nothing', () => {
    const zpl = zplOf([text({ content: '{{precoDe}}' })], [vars({ precoDe: '' })]);
    expect(zpl).not.toContain('^A0N');
  });

  it('a struck-through text gets a line over it', () => {
    const zpl = zplOf([text({ content: 'R$ 99,90', strike: true })], [vars()]);
    expect(zpl).toMatch(/\^GB\d+,\d+,\d+\^FS/);
  });

  it('a valid EAN-13 goes as ^BE (the printer adds the check digit); a SKU as Code 128', () => {
    const ean: LabelElement = { id: 'b', type: 'barcode', x: 2, y: 10, w: 36, h: 12, source: 'ean', showText: true };
    const sku: LabelElement = { ...ean, id: 's', source: 'sku' };
    const zpl = zplOf([ean, sku], [vars({ ean: '7891234567895', sku: 'CAM-001' })]);
    expect(zpl).toMatch(/\^BEN,\d+,Y,N\^FD789123456789\^FS/);
    expect(zpl).toMatch(/\^BCN,\d+,Y,N,N,A\^FH_\^FDCAM-001\^FS/);
    expect(zpl).toMatch(/\^BY[1-9],/);
  });

  it('no barcode for a value it cannot encode', () => {
    const sku: LabelElement = { id: 's', type: 'barcode', x: 2, y: 10, w: 36, h: 12, source: 'sku', showText: false };
    expect(zplOf([sku], [vars({ sku: 'Calça' })])).not.toContain('^BC');
  });

  it('QR code, lines and boxes', () => {
    const els: LabelElement[] = [
      { id: 'q', type: 'qrcode', x: 25, y: 2, w: 12, h: 12, content: 'https://loja.com/{{sku}}' },
      { id: 'l', type: 'line', x: 2, y: 20, w: 36, h: 0.3 },
      { id: 'c', type: 'box', x: 0.5, y: 0.5, w: 39, h: 24, borderWidth: 0.3 },
    ];
    const zpl = zplOf(els, [vars({ sku: 'CAM-001' })]);
    expect(zpl).toMatch(/\^BQN,2,\d+\^FH_\^FDQA,https:\/\/loja.com\/CAM-001\^FS/);
    expect(zpl).toContain(`^GB${mmToDots(36, 203)},${mmToDots(0.3, 203)},${mmToDots(0.3, 203)}^FS`);
    expect(zpl).toContain(`^GB${mmToDots(39, 203)},${mmToDots(24, 203)},${mmToDots(0.3, 203)}^FS`);
  });

  it('three columns: each label of the row at its own slot', () => {
    const zpl = zplOf([text({ x: 0 })], [vars({ nome: 'A' }), vars({ nome: 'B' }), vars({ nome: 'C' })], {}, 3);
    expect(zpl.match(/\^XA/g)).toHaveLength(1);
    expect(zpl).toContain(`^FO${mmToDots(1.5, 203)},`);
    expect(zpl).toContain(`^FO${mmToDots(43.5, 203)},`);
    expect(zpl).toContain(`^FO${mmToDots(85.5, 203)},`);
  });

  it('applies the calibration of this computer, never below zero', () => {
    const zpl = zplOf([text({ x: 0, y: 0 })], [vars()], { offset: { x: 1, y: -5 } });
    expect(zpl).toContain(`^FO${mmToDots(2.5, 203)},0`);
  });
});

describe('zplFileName', () => {
  it('names the file after the template, without accents or spaces', () => {
    expect(zplFileName('Gôndola 40x25')).toBe('etiquetas-gondola-40x25.zpl');
  });
});
