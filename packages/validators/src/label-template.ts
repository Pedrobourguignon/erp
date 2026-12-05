import { z } from 'zod';
import { findUnknownLabelVariable } from './label-variables';

/**
 * Modelo de etiqueta: o papel (folha A4/Carta ou rolo de térmica), a grade de
 * etiquetas nesse papel e os elementos desenhados em cada etiqueta, tudo em mm.
 *
 * Folha e rolo são o mesmo modelo: o rolo é uma "folha" de uma linha só, da
 * altura da etiqueta — o driver da térmica avança uma página por linha.
 */

export const LABEL_MEDIA = ['SHEET', 'ROLL'] as const;
export type LabelMedia = (typeof LABEL_MEDIA)[number];

const mm = (label: string, min: number, max: number) =>
  z
    .number({ invalid_type_error: `${label}: informe um número` })
    .min(min, `${label}: mínimo de ${min} mm`)
    .max(max, `${label}: máximo de ${max} mm`);

const box = {
  id: z.string().min(1).max(40),
  x: z.number().min(0, 'Um elemento passa da borda da etiqueta'),
  y: z.number().min(0, 'Um elemento passa da borda da etiqueta'),
  w: z.number().positive().max(500),
  h: z.number().positive().max(500),
};

const content = z
  .string()
  .max(500, 'O texto tem no máximo 500 caracteres')
  .superRefine((text, ctx) => {
    const unknown = findUnknownLabelVariable(text);
    if (unknown) ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Variável desconhecida: {{${unknown}}}` });
  });

export const labelElementSchema = z.discriminatedUnion('type', [
  z.object({
    ...box,
    type: z.literal('text'),
    content,
    fontSize: z.number().min(4, 'Fonte mínima de 4 pt').max(96, 'Fonte máxima de 96 pt'),
    bold: z.boolean().default(false),
    italic: z.boolean().optional(),
    strike: z.boolean().optional(),
    align: z.enum(['left', 'center', 'right']).default('left'),
    maxLines: z.number().int().min(1).max(10).default(1),
  }),
  z.object({ ...box, type: z.literal('barcode'), source: z.enum(['ean', 'sku']), showText: z.boolean().default(true) }),
  z.object({ ...box, type: z.literal('qrcode'), content }),
  z.object({ ...box, type: z.literal('line') }),
  z.object({ ...box, type: z.literal('box'), borderWidth: z.number().min(0.1).max(5).default(0.3) }),
]);

export type LabelElement = z.infer<typeof labelElementSchema>;
export type LabelElementType = LabelElement['type'];

export const labelLayoutSchema = z.object({
  media: z.enum(LABEL_MEDIA),
  pageWidthMm: mm('Largura do papel', 10, 500),
  pageHeightMm: mm('Altura do papel', 10, 500),
  labelWidthMm: mm('Largura da etiqueta', 5, 500),
  labelHeightMm: mm('Altura da etiqueta', 5, 500),
  columns: z.number().int().min(1, 'Pelo menos 1 coluna').max(20, 'No máximo 20 colunas'),
  rows: z.number().int().min(1, 'Pelo menos 1 linha').max(50, 'No máximo 50 linhas'),
  marginTopMm: mm('Margem superior', 0, 100),
  marginLeftMm: mm('Margem esquerda', 0, 100),
  gapXMm: mm('Espaço entre colunas', 0, 100),
  gapYMm: mm('Espaço entre linhas', 0, 100),
});

export type LabelLayout = z.infer<typeof labelLayoutSchema>;

const TOLERANCE_MM = 0.05;
const round2 = (value: number) => Math.round(value * 100) / 100;
const fmt = (value: number) => round2(value).toLocaleString('pt-BR', { maximumFractionDigits: 2 });

export const labelTemplateSchema = labelLayoutSchema
  .extend({
    name: z.string().trim().min(1, 'Informe o nome do modelo').max(100, 'O nome tem no máximo 100 caracteres'),
    elements: z.array(labelElementSchema).max(40, 'No máximo 40 elementos por etiqueta'),
    /** `{{parcelado}}`: em até quantas vezes (1 = não mostra parcelado). */
    installments: z
      .number({ invalid_type_error: 'Informe o número de parcelas' })
      .int('O número de parcelas é inteiro')
      .min(1, 'Informe ao menos 1 parcela')
      .max(24, 'Parcele em no máximo 24 vezes')
      .default(3),
    /** Parcela mínima, em centavos (0 = sem mínimo). */
    minInstallmentCents: z
      .number({ invalid_type_error: 'Informe a parcela mínima' })
      .int()
      .min(0, 'A parcela mínima não pode ser negativa')
      .max(10_000_000, 'Parcela mínima alta demais')
      .default(0),
  })
  .superRefine((t, ctx) => {
    const usedWidth = t.marginLeftMm + t.columns * t.labelWidthMm + (t.columns - 1) * t.gapXMm;
    if (usedWidth > t.pageWidthMm + TOLERANCE_MM) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['columns'],
        message: `As ${t.columns} colunas ocupam ${fmt(usedWidth)} mm e a folha tem ${fmt(t.pageWidthMm)} mm de largura`,
      });
    }
    const usedHeight = t.marginTopMm + t.rows * t.labelHeightMm + (t.rows - 1) * t.gapYMm;
    if (usedHeight > t.pageHeightMm + TOLERANCE_MM) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['rows'],
        message: `As ${t.rows} linhas ocupam ${fmt(usedHeight)} mm e a folha tem ${fmt(t.pageHeightMm)} mm de altura`,
      });
    }
    t.elements.forEach((el, index) => {
      if (el.x + el.w > t.labelWidthMm + TOLERANCE_MM || el.y + el.h > t.labelHeightMm + TOLERANCE_MM) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['elements', index],
          message: `Um elemento passa da borda da etiqueta (${fmt(t.labelWidthMm)} × ${fmt(t.labelHeightMm)} mm)`,
        });
      }
    });
  });

export type LabelTemplateInput = z.input<typeof labelTemplateSchema>;
export type LabelTemplateData = z.output<typeof labelTemplateSchema>;

/** Width of a thermal roll page: the labels, the gaps between them and a margin on each side. */
export function rollPageWidth(l: Pick<LabelLayout, 'labelWidthMm' | 'columns' | 'gapXMm' | 'marginLeftMm'>): number {
  return round2(l.columns * l.labelWidthMm + (l.columns - 1) * l.gapXMm + 2 * l.marginLeftMm);
}

export interface LabelSlot {
  x: number;
  y: number;
}

/** Top-left corner of every label position on one page, row by row. */
export function labelSlots(l: LabelLayout): LabelSlot[] {
  const slots: LabelSlot[] = [];
  for (let row = 0; row < l.rows; row += 1) {
    for (let col = 0; col < l.columns; col += 1) {
      slots.push({
        x: round2(l.marginLeftMm + col * (l.labelWidthMm + l.gapXMm)),
        y: round2(l.marginTopMm + row * (l.labelHeightMm + l.gapYMm)),
      });
    }
  }
  return slots;
}

/**
 * Splits `count` labels into pages of `perPage` positions. `skip` positions of
 * the first page are left blank — the sheet that already lost some labels.
 * Each page lists the position indexes it fills.
 */
export function paginateLabels(count: number, perPage: number, skip: number): number[][] {
  const pages: number[][] = [];
  let position = Math.min(Math.max(skip, 0), perPage - 1);
  let page: number[] = [];
  for (let i = 0; i < count; i += 1) {
    page.push(position);
    position += 1;
    if (position === perPage) {
      pages.push(page);
      page = [];
      position = 0;
    }
  }
  if (page.length > 0) pages.push(page);
  return pages;
}
