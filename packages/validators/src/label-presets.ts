import type { LabelElement, LabelLayout } from './label-template';
import { rollPageWidth } from './label-template';

/**
 * Papéis prontos, para o lojista não medir nada. As folhas seguem as medidas
 * padrão de mercado (as mesmas da Pimaco e da Avery equivalentes); como cada
 * impressora puxa o papel um pouco diferente, a impressão tem um ajuste fino
 * de deslocamento em vez de exigir margens exatas aqui.
 */

export interface LabelPreset {
  id: string;
  name: string;
  description: string;
  layout: LabelLayout;
}

function sheet(
  id: string, name: string, description: string,
  page: [number, number], label: [number, number], grid: [number, number],
  margins: [number, number], gapX: number,
): LabelPreset {
  return {
    id, name, description,
    layout: {
      media: 'SHEET', pageWidthMm: page[0], pageHeightMm: page[1],
      labelWidthMm: label[0], labelHeightMm: label[1], columns: grid[0], rows: grid[1],
      marginTopMm: margins[0], marginLeftMm: margins[1], gapXMm: gapX, gapYMm: 0,
    },
  };
}

function roll(id: string, name: string, description: string, label: [number, number], columns: number, gapX = 2, margin = 1.5): LabelPreset {
  const base = { labelWidthMm: label[0], columns, gapXMm: columns > 1 ? gapX : 0, marginLeftMm: margin };
  return {
    id, name, description,
    layout: {
      media: 'ROLL', pageWidthMm: rollPageWidth(base), pageHeightMm: label[1],
      labelWidthMm: label[0], labelHeightMm: label[1], columns, rows: 1,
      marginTopMm: 0, marginLeftMm: margin, gapXMm: base.gapXMm, gapYMm: 0,
    },
  };
}

const A4: [number, number] = [210, 297];
const LETTER: [number, number] = [215.9, 279.4];

export const LABEL_PRESETS: LabelPreset[] = [
  roll('roll-40x25', 'Térmica 40 × 25 mm', 'Rolo de 1 coluna — preço e código de barras', [40, 25], 1),
  roll('roll-40x25-2', 'Térmica 40 × 25 mm, 2 colunas', 'Rolo de 2 colunas (≈ 85 mm de largura)', [40, 25], 2),
  roll('roll-33x22-3', 'Térmica 33 × 22 mm, 3 colunas', 'Rolo de 3 colunas (≈ 106 mm) — peças pequenas', [33, 22], 3),
  roll('roll-50x30', 'Térmica 50 × 30 mm', 'Rolo de 1 coluna — gôndola e caixa', [50, 30], 1),
  // Medido num rolo de tag real: as duas são coladas; a margem completa os 105 mm do papel.
  roll('roll-50x75-2', 'Térmica 50 × 75 mm, 2 colunas (tag)', 'Tag de roupa em rolo de 105 mm, etiquetas sem espaço entre elas', [50, 75], 2, 0, 2.5),
  roll('roll-60x40', 'Térmica 60 × 40 mm', 'Rolo de 1 coluna — com espaço para promoção', [60, 40], 1),
  roll('roll-100x50', 'Térmica 100 × 50 mm', 'Rolo de 1 coluna — prateleira e caixa grande', [100, 50], 1),
  sheet('a4-65', 'A4 — 65 etiquetas (38,1 × 21,2 mm)', 'Pimaco A4251 e equivalentes', A4, [38.1, 21.2], [5, 13], [10.7, 4.75], 2.5),
  sheet('a4-33', 'A4 — 33 etiquetas (64 × 24,3 mm)', 'Folha A4 de 3 × 11', A4, [64, 24.3], [3, 11], [14.85, 7.25], 2.5),
  sheet('a4-21', 'A4 — 21 etiquetas (63,5 × 38,1 mm)', 'Folha A4 de 3 × 7', A4, [63.5, 38.1], [3, 7], [15.15, 7.25], 2.5),
  sheet('a4-14', 'A4 — 14 etiquetas (99,1 × 38,1 mm)', 'Folha A4 de 2 × 7', A4, [99.1, 38.1], [2, 7], [15.15, 4.65], 2.5),
  sheet('letter-30', 'Carta — 30 etiquetas (66,7 × 25,4 mm)', 'Pimaco 6180 e equivalentes', LETTER, [66.7, 25.4], [3, 10], [12.7, 4.76], 3.18),
];

/**
 * A starting design sized to the label: name on top, price, and the barcode at
 * the bottom. Everything stays inside the label, whatever its size.
 */
export function starterLabelElements(widthMm: number, heightMm: number): LabelElement[] {
  const pad = Math.min(1.5, widthMm * 0.05);
  const inner = Math.round((widthMm - 2 * pad) * 10) / 10;
  const unit = (heightMm - 2 * pad) / 10;
  const nameSize = Math.max(5, Math.min(14, Math.round(unit * 2.2)));
  const priceSize = Math.max(7, Math.min(28, Math.round(unit * 3.6)));
  const r = (v: number) => Math.round(v * 10) / 10;
  return [
    { id: 'nome', type: 'text', x: pad, y: pad, w: inner, h: r(unit * 2.5), content: '{{nome}}', fontSize: nameSize, bold: false, align: 'left' },
    { id: 'preco', type: 'text', x: pad, y: r(pad + unit * 2.6), w: inner, h: r(unit * 3), content: '{{preco}}', fontSize: priceSize, bold: true, align: 'left' },
    { id: 'barras', type: 'barcode', x: pad, y: r(pad + unit * 5.8), w: inner, h: r(unit * 4.1), source: 'ean', showText: true },
  ];
}
