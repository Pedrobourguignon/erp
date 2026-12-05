/**
 * Factory for label templates as Prisma returns them, with the sheet of 65
 * labels (38,1 × 21,2 mm) as the default paper.
 */
export interface FactoryLabelTemplate {
  id: string;
  tenantId: string;
  name: string;
  media: 'SHEET' | 'ROLL';
  pageWidthMm: number;
  pageHeightMm: number;
  labelWidthMm: number;
  labelHeightMm: number;
  columns: number;
  rows: number;
  marginTopMm: number;
  marginLeftMm: number;
  gapXMm: number;
  gapYMm: number;
  elements: unknown[];
  installments: number;
  minInstallmentCents: number;
  isDefault: boolean;
  categories: { category: { id: string; name: string } }[];
  brands: { brand: { id: string; name: string } }[];
  createdAt: Date;
  updatedAt: Date;
}

let seq = 0;

export function buildLabelTemplate(overrides: Partial<FactoryLabelTemplate> = {}): FactoryLabelTemplate {
  seq++;
  return {
    id: `lt-${seq}`,
    tenantId: 'tenant-uuid-001',
    name: `Modelo ${seq}`,
    media: 'SHEET',
    pageWidthMm: 210,
    pageHeightMm: 297,
    labelWidthMm: 38.1,
    labelHeightMm: 21.2,
    columns: 5,
    rows: 13,
    marginTopMm: 10.7,
    marginLeftMm: 4.75,
    gapXMm: 2.5,
    gapYMm: 0,
    elements: [
      { id: 'nome', type: 'text', x: 1, y: 1, w: 36, h: 6, content: '{{nome}}', fontSize: 7, bold: false, align: 'left', maxLines: 2 },
    ],
    installments: 3,
    minInstallmentCents: 0,
    isDefault: false,
    categories: [],
    brands: [],
    createdAt: new Date('2026-12-05T12:00:00.000Z'),
    updatedAt: new Date('2026-12-05T12:00:00.000Z'),
    ...overrides,
  };
}

/** The create/update payload matching `buildLabelTemplate`. */
export function buildLabelTemplatePayload(overrides: Record<string, unknown> = {}) {
  const { id: _id, tenantId: _t, categories: _c, brands: _b, createdAt: _ca, updatedAt: _ua, isDefault: _d, ...rest } =
    buildLabelTemplate();
  return { ...rest, name: 'Gôndola A4', categoryIds: [] as string[], brandIds: [] as string[], ...overrides };
}
