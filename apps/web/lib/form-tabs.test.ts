import { describe, it, expect } from 'vitest';

import {
  countErrorsByTab,
  firstTabWithError,
  totalErrorCount,
  invalidSubmitMessage,
  invalidFieldsMessage,
} from './form-tabs';

/**
 * AE-11: "Publicar Produto" não fazia nada porque o erro estava numa aba
 * oculta. Estes testes fixam o comportamento que impede isso de voltar.
 */

const FIELDS_BY_TAB = {
  geral: ['name', 'sku', 'category'],
  precos: ['costPrice', 'salePrice'],
  fiscal: ['ncm', 'ean', 'cfop'],
};

const TAB_ORDER = ['geral', 'precos', 'fiscal'];

describe('countErrorsByTab', () => {
  it('counts the errors of each tab', () => {
    const errors = { salePrice: {}, ncm: {}, ean: {} };

    expect(countErrorsByTab(errors, FIELDS_BY_TAB)).toEqual({
      precos: 1,
      fiscal: 2,
    });
  });

  it('omits tabs with no error', () => {
    expect(countErrorsByTab({ name: {} }, FIELDS_BY_TAB)).toEqual({ geral: 1 });
  });

  it('is empty when the form is valid', () => {
    expect(countErrorsByTab({}, FIELDS_BY_TAB)).toEqual({});
  });

  it('ignores an error on a field that belongs to no tab', () => {
    expect(countErrorsByTab({ root: {} }, FIELDS_BY_TAB)).toEqual({});
  });
});

describe('firstTabWithError', () => {
  it('follows the order the tabs appear on screen, not the order of the errors', () => {
    // O erro do fiscal foi reportado primeiro, mas Preços vem antes na tela.
    const errors = { ncm: {}, salePrice: {} };

    expect(firstTabWithError(errors, FIELDS_BY_TAB, TAB_ORDER)).toBe('precos');
  });

  it('is the exact case of AE-11: name and sku filled, price missing', () => {
    expect(
      firstTabWithError({ salePrice: {} }, FIELDS_BY_TAB, TAB_ORDER),
    ).toBe('precos');
  });

  it('is null when nothing is wrong', () => {
    expect(firstTabWithError({}, FIELDS_BY_TAB, TAB_ORDER)).toBeNull();
  });
});

describe('totalErrorCount', () => {
  it('counts every field with an error', () => {
    expect(totalErrorCount({ name: {}, salePrice: {} })).toBe(2);
    expect(totalErrorCount({})).toBe(0);
  });
});

describe('invalidSubmitMessage', () => {
  it('uses the singular for one field', () => {
    expect(invalidSubmitMessage(1)).toMatch(/Existe um campo/);
  });

  it('uses the plural, with the count, for more', () => {
    expect(invalidSubmitMessage(3)).toMatch(/Existem 3 campos/);
  });

  it('never says "0 campos"', () => {
    expect(invalidSubmitMessage(0)).toMatch(/Existe um campo/);
  });
});

/**
 * Produção: "Existe um campo obrigatório não preenchido ou inválido." na
 * edição de produto, sem dizer qual. O toast tem que nomear o campo — o
 * contador sozinho não leva o usuário a lugar nenhum.
 */
describe('invalidFieldsMessage', () => {
  const LABELS = { markup: 'Markup %', ncm: 'NCM', weight: 'Peso (kg)' };

  it('names the single field with a problem', () => {
    expect(invalidFieldsMessage({ markup: {} }, LABELS)).toBe(
      'Corrija o campo destacado: Markup %.',
    );
  });

  it('lists every field, in the order of the labels map', () => {
    expect(invalidFieldsMessage({ weight: {}, markup: {} }, LABELS)).toBe(
      'Corrija os campos destacados: Markup % e Peso (kg).',
    );
    expect(invalidFieldsMessage({ weight: {}, ncm: {}, markup: {} }, LABELS)).toBe(
      'Corrija os campos destacados: Markup %, NCM e Peso (kg).',
    );
  });

  it('counts the fields it cannot name instead of hiding them', () => {
    expect(invalidFieldsMessage({ markup: {}, foo: {} }, LABELS)).toBe(
      'Corrija os campos destacados: Markup % e mais 1 campo.',
    );
    expect(invalidFieldsMessage({ markup: {}, foo: {}, bar: {} }, LABELS)).toBe(
      'Corrija os campos destacados: Markup % e mais 2 campos.',
    );
  });

  it('falls back to the count when no field has a label', () => {
    expect(invalidFieldsMessage({ foo: {} }, LABELS)).toBe(invalidSubmitMessage(1));
    expect(invalidFieldsMessage({ foo: {}, bar: {} })).toBe(invalidSubmitMessage(2));
  });
});
