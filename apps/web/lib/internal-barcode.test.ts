import { internalEan13, isInternalBarcode, isValidGTIN } from '@erp/validators';
import { describe, it, expect } from 'vitest';

/**
 * Código de barras interno da loja: EAN-13 na faixa 20–29, que a GS1 reserva
 * para uso interno e nunca dá a um fabricante. Vale dentro da loja (leitor do
 * balcão, etiqueta), não na NF-e, que só aceita GTIN registrado.
 */
describe('internalEan13', () => {
  it('is an EAN-13 with prefix 20, the sequence and a valid check digit', () => {
    const code = internalEan13(1);
    expect(code).toBe('2000000000015');
    expect(code).toHaveLength(13);
    expect(isValidGTIN(code)).toBe(true);
    expect(isValidGTIN(internalEan13(9_876_543_210))).toBe(true);
  });

  it('refuses a sequence that does not fit 10 digits', () => {
    expect(() => internalEan13(0)).toThrow(RangeError);
    expect(() => internalEan13(10_000_000_000)).toThrow(RangeError);
  });
});

describe('isInternalBarcode', () => {
  it('recognises the in-store range 20–29, which the NF-e must send as SEM GTIN', () => {
    expect(isInternalBarcode('2000000000015')).toBe(true);
    expect(isInternalBarcode('2912345678909')).toBe(true);
    expect(isInternalBarcode('7891234567895')).toBe(false);
    expect(isInternalBarcode('20000000')).toBe(false);
    expect(isInternalBarcode(null)).toBe(false);
  });
});
