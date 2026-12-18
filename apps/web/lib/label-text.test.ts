import { describe, it, expect } from 'vitest';

import { isEmptyLabelText, labelTextLines } from './label-text';

describe('isEmptyLabelText', () => {
  it('hides a text whose variables all came back empty, fixed words included', () => {
    expect(isEmptyLabelText('{{precoDe}}', { precoDe: '' })).toBe(true);
    expect(isEmptyLabelText('De {{precoDe}}', { precoDe: '' })).toBe(true);
    expect(isEmptyLabelText('Tam: {{ variacao }}', { variacao: '  ' })).toBe(true);
  });

  it('keeps it when one variable has a value, or when it has no variable at all', () => {
    expect(isEmptyLabelText('{{nome}} {{variacao}}', { nome: 'Camiseta', variacao: '' })).toBe(false);
    expect(isEmptyLabelText('Oferta', {})).toBe(false);
  });
});

describe('labelTextLines', () => {
  it('counts the lines that fit the height', () => {
    expect(labelTextLines(3.3, 8)).toBe(1);
    expect(labelTextLines(6.2, 8)).toBe(1);
    expect(labelTextLines(6.5, 8)).toBe(2);
    expect(labelTextLines(10, 8)).toBe(3);
  });

  it('a box lower than one line still shows one', () => {
    expect(labelTextLines(1, 8)).toBe(1);
  });
});
