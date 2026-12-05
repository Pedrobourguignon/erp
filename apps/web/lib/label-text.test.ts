import { describe, it, expect } from 'vitest';

import { isEmptyLabelText } from './label-text';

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
