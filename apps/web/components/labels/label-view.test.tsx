import { buildLabelVariables, type LabelElement } from '@erp/validators';
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';

import { LabelView } from './label-view';

const variables = buildLabelVariables(
  { name: 'Camiseta Básica', sku: 'CAM-001', ean: '7891234567895', salePrice: 89.9, promoPrice: null, categoryName: null, brandName: null, variantName: null },
  { companyName: 'Loja', todayKey: '2026-12-05' },
);

const elements: LabelElement[] = [
  { id: 'n', type: 'text', x: 1, y: 1, w: 30, h: 5, content: '{{nome}} · {{sku}}', fontSize: 8, bold: true, align: 'left' },
  { id: 'de', type: 'text', x: 1, y: 7, w: 30, h: 4, content: 'De {{precoDe}}', fontSize: 6, bold: false, align: 'left' },
  { id: 'vazio', type: 'text', x: 1, y: 7, w: 30, h: 4, content: '{{precoDe}}', fontSize: 6, bold: false, align: 'left' },
  { id: 'b', type: 'barcode', x: 1, y: 12, w: 30, h: 10, source: 'ean', showText: true },
];

describe('LabelView', () => {
  it('prints the text with the product data', () => {
    render(<LabelView widthMm={40} heightMm={25} elements={elements} variables={variables} />);
    expect(screen.getByText('Camiseta Básica · CAM-001')).toBeInTheDocument();
  });

  it('an element whose variables are all empty prints nothing', () => {
    const { container } = render(<LabelView widthMm={40} heightMm={25} elements={elements} variables={variables} />);
    expect(container.querySelectorAll('[data-element-id="vazio"]')).toHaveLength(0);
    // "De {{precoDe}}" sem promoção: o "De" sozinho na gôndola confunde o cliente.
    expect(container.querySelectorAll('[data-element-id="de"]')).toHaveLength(0);
  });

  it('draws the barcode as an image of the EAN', () => {
    render(<LabelView widthMm={40} heightMm={25} elements={elements} variables={variables} />);
    expect(screen.getByRole('img', { name: 'Código de barras 7891234567895' })).toBeInTheDocument();
  });

  it('a product without EAN prints the label without the bars', () => {
    const noEan = { ...variables, ean: '' };
    render(<LabelView widthMm={40} heightMm={25} elements={elements} variables={noEan} />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('a long text wraps onto every line that fits the height, and is only cut when the height ends', () => {
    const name: LabelElement = { id: 'n', type: 'text', x: 1, y: 1, w: 30, h: 10, content: '{{nome}}', fontSize: 8, bold: false, align: 'left' };
    const { rerender } = render(<LabelView widthMm={40} heightMm={25} elements={[name]} variables={variables} />);
    // 8 pt com entrelinha 1,15 = 3,25 mm por linha.
    expect(screen.getByText('Camiseta Básica').style.webkitLineClamp).toBe('3');
    rerender(<LabelView widthMm={40} heightMm={25} elements={[{ ...name, h: 5 }]} variables={variables} />);
    expect(screen.getByText('Camiseta Básica').style.webkitLineClamp).toBe('1');
  });

  it('a height that is not a whole number of lines does not show a piece of the line after the "…"', () => {
    const name: LabelElement = { id: 'n', type: 'text', x: 1, y: 1, w: 30, h: 9, content: '{{nome}}', fontSize: 8, bold: false, align: 'left' };
    render(<LabelView widthMm={40} heightMm={25} elements={[name]} variables={variables} />);
    // Cabem 2,8 linhas: com altura fixa, a 3ª apareceria cortada debaixo das reticências.
    const { height, maxHeight, webkitLineClamp } = screen.getByText('Camiseta Básica').style;
    expect({ height, maxHeight, webkitLineClamp }).toEqual({ height: 'auto', maxHeight: '9mm', webkitLineClamp: '2' });
  });

  it('a line prints even with the browser background graphics off', () => {
    const line: LabelElement = { id: 'l', type: 'line', x: 1, y: 1, w: 30, h: 0.3 };
    const { container } = render(<LabelView widthMm={40} heightMm={25} elements={[line]} variables={variables} />);
    expect(container.querySelector('[data-element-id="l"]')).toHaveClass('[print-color-adjust:exact]');
  });

  it('is sized in millimetres', () => {
    const { container } = render(<LabelView widthMm={40} heightMm={25} elements={[]} variables={variables} />);
    expect((container.firstChild as HTMLElement).style.width).toBe('40mm');
    expect((container.firstChild as HTMLElement).style.height).toBe('25mm');
  });
});
