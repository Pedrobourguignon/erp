import { describe, it, expect } from 'vitest';

import { MAX_LABELS_PER_PRINT } from '@/lib/label-print-plan';

import { printBlocker } from './print-actions';

const ok = { groups: [], totalLabels: 3, withoutTemplate: [], tooMany: false };

describe('printBlocker', () => {
  it('lets a complete batch print', () => {
    expect(printBlocker(ok)).toBeNull();
  });

  it('says how many lines have no template', () => {
    expect(printBlocker({ ...ok, withoutTemplate: ['a', 'b'] })).toBe(
      '2 linhas estão sem modelo. Escolha o modelo na tabela ou um modelo para o lote.',
    );
    expect(printBlocker({ ...ok, withoutTemplate: ['a'] })).toMatch(/^1 linha está sem modelo/);
  });

  it('asks for a quantity when every line is zero', () => {
    expect(printBlocker({ ...ok, totalLabels: 0 })).toBe('Informe quantas etiquetas imprimir.');
  });

  it('refuses a batch above the limit, with both numbers', () => {
    expect(printBlocker({ ...ok, totalLabels: 6000, tooMany: true })).toBe(
      `São 6000 etiquetas; imprima no máximo ${MAX_LABELS_PER_PRINT} por vez.`,
    );
  });
});
