import type * as Bwip from 'bwip-js/generic';
import { describe, it, expect, vi } from 'vitest';

const drawn = vi.hoisted(() => [] as Array<Record<string, unknown>>);
vi.mock('bwip-js/generic', async (importOriginal) => {
  const actual = await importOriginal<typeof Bwip>();
  return {
    ...actual,
    toSVG: (opts: Parameters<typeof actual.toSVG>[0]) => {
      drawn.push(opts as unknown as Record<string, unknown>);
      return actual.toSVG(opts);
    },
  };
});

import { barcodeImage, qrCodeImage } from './label-barcode';

/**
 * Códigos de barras e QR viram uma imagem SVG (data URI). Imagem e não HTML:
 * o texto do produto nunca entra na página como marcação.
 */

function svgOf(uri: string): string {
  return decodeURIComponent(uri.replace('data:image/svg+xml;charset=utf-8,', ''));
}

describe('barcodeImage', () => {
  it('draws a valid EAN-13 as EAN-13', () => {
    const uri = barcodeImage('7891234567895', true);
    expect(uri).toMatch(/^data:image\/svg\+xml;charset=utf-8,/);
    expect(svgOf(uri!)).toContain('<svg');
  });

  it('draws a SKU as Code 128', () => {
    expect(barcodeImage('CAM-001', false)).toMatch(/^data:image\/svg\+xml/);
  });

  it('has no image for an empty code', () => {
    expect(barcodeImage('', true)).toBeNull();
    expect(barcodeImage(null, true)).toBeNull();
  });

  it('answers null instead of throwing for a code it cannot draw', () => {
    // Code 128 só aceita ASCII: um SKU com "ç" não pode derrubar a impressão do lote.
    expect(barcodeImage('Calça-ç', true)).toBeNull();
  });

  it('an EAN keeps its standard digit layout: centring the number put the middle guard bars across it', () => {
    drawn.length = 0;
    barcodeImage('2000000000046', true);
    barcodeImage('96385074', true);
    expect(drawn.map((o) => o.bcid)).toEqual(['ean13', 'ean8']);
    for (const opts of drawn) {expect(opts).not.toHaveProperty('textxalign');}
  });

  it('a Code 128 centres its text under the bars', () => {
    drawn.length = 0;
    barcodeImage('WALK-A-1', true);
    expect(drawn[0]).toMatchObject({ bcid: 'code128', textxalign: 'center' });
  });

  it('the human-readable text is optional', () => {
    const withText = svgOf(barcodeImage('7891234567895', true)!);
    const without = svgOf(barcodeImage('7891234567895', false)!);
    expect(withText.length).toBeGreaterThan(without.length);
  });
});

describe('qrCodeImage', () => {
  it('draws any text, including accents', () => {
    expect(qrCodeImage('https://loja.exemplo/camiseta-básica')).toMatch(/^data:image\/svg\+xml/);
  });

  it('has no image for an empty text', () => {
    expect(qrCodeImage('')).toBeNull();
  });
});
