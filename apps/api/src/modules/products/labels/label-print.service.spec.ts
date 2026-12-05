import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { LabelPrintService, MAX_PRODUCTS_PER_PRINT } from './label-print.service';
import { PrismaService } from '../../../database/prisma/prisma.service';

/**
 * O que vai para o papel: uma linha por produto (ou por variação), com os
 * dados que a etiqueta imprime, o estoque para sugerir a quantidade e o modelo
 * que a categoria/marca/padrão escolhe.
 */

const TENANT = 'tenant-uuid-001';
const D = (v: string) => new Prisma.Decimal(v);

function product(overrides: Record<string, unknown> = {}) {
  return {
    id: 'p-1',
    name: 'Camiseta Básica',
    sku: 'CAM-001',
    ean: '7891234567895',
    salePrice: D('89.9000'),
    promoPrice: null,
    categoryId: 'camisetas',
    brandId: null,
    category: { name: 'Camisetas' },
    brand: null,
    variants: [],
    ...overrides,
  };
}

describe('LabelPrintService', () => {
  let service: LabelPrintService;
  let prisma: {
    product: { findMany: jest.Mock; count: jest.Mock };
    category: { findMany: jest.Mock };
    inventoryItem: { groupBy: jest.Mock };
    labelTemplate: { findFirst: jest.Mock };
    labelTemplateCategory: { findMany: jest.Mock };
    labelTemplateBrand: { findMany: jest.Mock };
    tenant: { findUnique: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      product: { findMany: jest.fn().mockResolvedValue([product()]), count: jest.fn().mockResolvedValue(1) },
      category: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'roupas', parentId: null },
          { id: 'camisetas', parentId: 'roupas' },
        ]),
      },
      inventoryItem: { groupBy: jest.fn().mockResolvedValue([]) },
      labelTemplate: { findFirst: jest.fn().mockResolvedValue({ id: 'tpl-padrao' }) },
      labelTemplateCategory: { findMany: jest.fn().mockResolvedValue([{ categoryId: 'roupas', templateId: 'tpl-roupa' }]) },
      labelTemplateBrand: { findMany: jest.fn().mockResolvedValue([]) },
      tenant: { findUnique: jest.fn().mockResolvedValue({ name: 'Loja Centro' }) },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [LabelPrintService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get(LabelPrintService);
  });

  it('needs products or a filter', async () => {
    await expect(service.items(TENANT, {})).rejects.toThrow(
      new BadRequestException('Escolha os produtos ou um filtro para imprimir etiquetas'),
    );
  });

  it('reads only the products of the tenant, never deleted ones', async () => {
    await service.items(TENANT, { productIds: ['p-1'] });
    expect(prisma.product.findMany.mock.calls[0][0].where).toMatchObject({
      tenantId: TENANT,
      deletedAt: null,
      id: { in: ['p-1'] },
    });
    expect(prisma.inventoryItem.groupBy.mock.calls[0][0].where).toMatchObject({ tenantId: TENANT });
    expect(prisma.labelTemplateCategory.findMany.mock.calls[0][0].where).toEqual({ tenantId: TENANT });
  });

  it('returns the label data, prices in reais, and the template of the parent category', async () => {
    const result = await service.items(TENANT, { productIds: ['p-1'] });
    expect(result.companyName).toBe('Loja Centro');
    expect(result.todayKey).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(result.items).toEqual([
      {
        key: 'p-1',
        productId: 'p-1',
        variantId: null,
        name: 'Camiseta Básica',
        variantName: null,
        sku: 'CAM-001',
        ean: '7891234567895',
        salePrice: 89.9,
        promoPrice: null,
        categoryName: 'Camisetas',
        brandName: null,
        stock: 0,
        templateId: 'tpl-roupa',
        templateSource: 'category',
      },
    ]);
  });

  it('prints one label line per active variant, with its own SKU, EAN and price', async () => {
    prisma.product.findMany.mockResolvedValue([
      product({
        promoPrice: D('79.9000'),
        variants: [
          { id: 'v-p', name: 'Azul - P', sku: 'CAM-001-P', ean: null, salePrice: null },
          { id: 'v-g', name: 'Azul - G', sku: 'CAM-001-G', ean: '96385074', salePrice: D('99.9000') },
        ],
      }),
    ]);
    const { items } = await service.items(TENANT, { productIds: ['p-1'] });
    expect(items.map((i) => [i.key, i.sku, i.ean, i.salePrice, i.promoPrice])).toEqual([
      ['p-1:v-p', 'CAM-001-P', null, 89.9, 79.9],
      // A variação com preço próprio não herda a promoção do produto.
      ['p-1:v-g', 'CAM-001-G', '96385074', 99.9, null],
    ]);
  });

  it('suggests the stock of the chosen warehouse', async () => {
    prisma.inventoryItem.groupBy.mockResolvedValue([
      { productId: 'p-1', variantId: null, _sum: { quantity: 12 } },
    ]);
    const { items } = await service.items(TENANT, { productIds: ['p-1'], warehouseId: 'wh-1' });
    expect(prisma.inventoryItem.groupBy.mock.calls[0][0].where).toMatchObject({ tenantId: TENANT, warehouseId: 'wh-1' });
    expect(items[0].stock).toBe(12);
  });

  it('a negative balance suggests zero labels', async () => {
    prisma.inventoryItem.groupBy.mockResolvedValue([{ productId: 'p-1', variantId: null, _sum: { quantity: -3 } }]);
    const { items } = await service.items(TENANT, { productIds: ['p-1'] });
    expect(items[0].stock).toBe(0);
  });

  it('keeps the order in which the products were picked', async () => {
    prisma.product.findMany.mockResolvedValue([product({ id: 'p-1' }), product({ id: 'p-2' })]);
    const { items } = await service.items(TENANT, { productIds: ['p-2', 'p-1'] });
    expect(items.map((i) => i.productId)).toEqual(['p-2', 'p-1']);
  });

  it('a category filter includes the subcategories', async () => {
    await service.items(TENANT, { categoryId: 'roupas' });
    expect(prisma.product.findMany.mock.calls[0][0].where.categoryId).toEqual({ in: ['roupas', 'camisetas'] });
  });

  it('refuses a filter that brings too many products, saying how many', async () => {
    prisma.product.count.mockResolvedValue(812);
    await expect(service.items(TENANT, { brandId: 'b-1' })).rejects.toThrow(
      `O filtro encontrou 812 produtos e o limite é de ${MAX_PRODUCTS_PER_PRINT} por impressão. Filtre por categoria ou marca.`,
    );
    expect(prisma.product.findMany).not.toHaveBeenCalled();
  });
});
