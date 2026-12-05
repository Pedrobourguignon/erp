import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { LabelSourcesService } from './label-sources.service';
import { MAX_PRODUCTS_PER_PRINT } from './label-print.service';
import { PrismaService } from '../../../database/prisma/prisma.service';

/**
 * De onde vem um lote de etiquetas além da escolha à mão: o que entrou no
 * estoque (uma etiqueta por unidade que entrou) e o que mudou de preço (a
 * etiqueta da gôndola ficou errada).
 */

const TENANT = 'tenant-uuid-001';

describe('LabelSourcesService', () => {
  let service: LabelSourcesService;
  let prisma: {
    inventoryMovement: { groupBy: jest.Mock };
    auditLog: { findMany: jest.Mock };
    product: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      inventoryMovement: { groupBy: jest.fn().mockResolvedValue([]) },
      auditLog: { findMany: jest.fn().mockResolvedValue([]) },
      product: { findMany: jest.fn().mockImplementation(({ where }) => Promise.resolve(where.id.in.map((id: string) => ({ id })))) },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [LabelSourcesService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get(LabelSourcesService);
  });

  describe('entries', () => {
    it('sums what entered since the civil day, one line per product or variant', async () => {
      prisma.inventoryMovement.groupBy.mockResolvedValue([
        { productId: 'p-1', variantId: null, _sum: { quantity: 12 } },
        { productId: 'p-2', variantId: 'v-m', _sum: { quantity: 3 } },
      ]);

      const result = await service.suggestions(TENANT, { source: 'entries', from: '2026-12-01' });

      expect(result.lines).toEqual([
        { key: 'p-1', productId: 'p-1', variantId: null, quantity: 12 },
        { key: 'p-2:v-m', productId: 'p-2', variantId: 'v-m', quantity: 3 },
      ]);
      const where = prisma.inventoryMovement.groupBy.mock.calls[0][0].where;
      expect(where).toMatchObject({ tenantId: TENANT, type: { in: ['ENTRY'] } });
      // 01/12 começa às 03:00 UTC em São Paulo.
      expect(where.createdAt.gte.toISOString()).toBe('2026-12-01T03:00:00.000Z');
    });

    it('with a warehouse, counts what arrived there, transfers included', async () => {
      await service.suggestions(TENANT, { source: 'entries', from: '2026-12-01', warehouseId: 'loja' });

      expect(prisma.inventoryMovement.groupBy.mock.calls[0][0].where).toMatchObject({
        toWarehouseId: 'loja',
        type: { in: ['ENTRY', 'TRANSFER'] },
      });
    });

    it('drops products that were deleted since', async () => {
      prisma.inventoryMovement.groupBy.mockResolvedValue([
        { productId: 'p-1', variantId: null, _sum: { quantity: 2 } },
        { productId: 'gone', variantId: null, _sum: { quantity: 5 } },
      ]);
      prisma.product.findMany.mockResolvedValue([{ id: 'p-1' }]);

      const result = await service.suggestions(TENANT, { source: 'entries', from: '2026-12-01' });

      expect(result.lines.map((l) => l.productId)).toEqual(['p-1']);
      expect(prisma.product.findMany.mock.calls[0][0].where).toMatchObject({ tenantId: TENANT, deletedAt: null });
    });
  });

  describe('price changes', () => {
    it('lists each product whose sale or promo price changed, once, without a quantity', async () => {
      prisma.auditLog.findMany.mockResolvedValue([
        { entityId: 'p-1', newData: { salePrice: 19.9 } },
        { entityId: 'p-2', newData: { costPrice: 8 } },
        { entityId: 'p-3', newData: { promoPrice: null } },
        { entityId: 'p-1', newData: { promoPrice: 15 } },
      ]);

      const result = await service.suggestions(TENANT, { source: 'price-changes', from: '2026-12-01' });

      expect(result.lines).toEqual([
        { key: 'p-1', productId: 'p-1', variantId: null, quantity: null },
        { key: 'p-3', productId: 'p-3', variantId: null, quantity: null },
      ]);
      expect(prisma.auditLog.findMany.mock.calls[0][0].where).toMatchObject({
        tenantId: TENANT,
        entity: 'Product',
        action: 'UPDATE',
      });
    });
  });

  it('refuses more products than one print takes', async () => {
    prisma.inventoryMovement.groupBy.mockResolvedValue(
      Array.from({ length: MAX_PRODUCTS_PER_PRINT + 1 }, (_, i) => ({ productId: `p-${i}`, variantId: null, _sum: { quantity: 1 } })),
    );

    await expect(service.suggestions(TENANT, { source: 'entries', from: '2026-11-01' })).rejects.toThrow(
      new BadRequestException(`Desde essa data são ${MAX_PRODUCTS_PER_PRINT + 1} produtos e o limite é de ${MAX_PRODUCTS_PER_PRINT} por impressão. Escolha uma data mais recente.`),
    );
  });

  it('refuses a date that is not a date', async () => {
    await expect(service.suggestions(TENANT, { source: 'entries', from: 'ontem' })).rejects.toThrow(BadRequestException);
  });
});
