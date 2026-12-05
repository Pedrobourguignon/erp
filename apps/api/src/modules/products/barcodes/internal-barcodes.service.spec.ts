import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { internalEan13 } from '@erp/validators';
import { InternalBarcodesService } from './internal-barcodes.service';
import { PrismaService } from '../../../database/prisma/prisma.service';

/**
 * Código de barras interno: o produto que veio sem código de fábrica ganha um
 * EAN-13 da faixa 20 da loja, para o leitor do balcão e a etiqueta.
 */

const TENANT = 'tenant-uuid-001';

describe('InternalBarcodesService', () => {
  let service: InternalBarcodesService;
  let last: number;
  let taken: Set<string>;
  let tx: {
    internalBarcodeSequence: { upsert: jest.Mock };
    product: { findMany: jest.Mock; update: jest.Mock };
    productVariant: { findMany: jest.Mock; update: jest.Mock };
  };
  let prisma: typeof tx & { $transaction: jest.Mock };

  beforeEach(async () => {
    last = 0;
    taken = new Set();
    const inUse = ({ where }: { where: { ean: { in: string[] } } }) =>
      Promise.resolve(where.ean.in.filter((c) => taken.has(c)).map((ean) => ({ ean })));
    tx = {
      internalBarcodeSequence: {
        upsert: jest.fn().mockImplementation(({ create, update }) => {
          last = last === 0 && create ? create.lastNumber : last + update.lastNumber.increment;
          return Promise.resolve({ lastNumber: last });
        }),
      },
      product: { findMany: jest.fn().mockImplementation(inUse), update: jest.fn() },
      productVariant: { findMany: jest.fn().mockImplementation(inUse), update: jest.fn() },
    };
    prisma = { ...tx, $transaction: jest.fn().mockImplementation((fn) => fn(tx)) };
    const module: TestingModule = await Test.createTestingModule({
      providers: [InternalBarcodesService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get(InternalBarcodesService);
  });

  describe('next', () => {
    it('reserves the next code of the company sequence', async () => {
      expect(await service.next(TENANT)).toEqual({ code: internalEan13(1) });
      expect(await service.next(TENANT)).toEqual({ code: internalEan13(2) });
      expect(tx.internalBarcodeSequence.upsert.mock.calls[0][0].where).toEqual({ tenantId: TENANT });
    });

    it('skips a code someone already typed on a product of the company', async () => {
      taken.add(internalEan13(1));
      expect(await service.next(TENANT)).toEqual({ code: internalEan13(2) });
      expect(tx.product.findMany.mock.calls[0][0].where).toMatchObject({ tenantId: TENANT, deletedAt: null });
      expect(tx.productVariant.findMany.mock.calls[0][0].where).toMatchObject({ product: { tenantId: TENANT, deletedAt: null } });
    });
  });

  describe('fill', () => {
    beforeEach(() => {
      // Fora da transação: os produtos escolhidos. Dentro: nenhum código em uso.
      prisma.product = { ...tx.product, findMany: jest.fn().mockResolvedValue([
              { id: 'sem', ean: null, variants: [] },
              { id: 'com', ean: '7891234567895', variants: [] },
        { id: 'grade', ean: null, variants: [{ id: 'P', ean: null }, { id: 'M', ean: '7891234567888' }] },
      ]) };
      tx.product.findMany = jest.fn().mockResolvedValue([]);
    });

    it('gives a code to each product and each active variant without one, never replacing a code', async () => {
      const result = await service.fill(TENANT, ['sem', 'com', 'grade']);

      expect(result).toEqual({ generated: 2, alreadyHad: 2 });
      expect(tx.product.update).toHaveBeenCalledTimes(1);
      expect(tx.product.update).toHaveBeenCalledWith({ where: { id: 'sem' }, data: { ean: internalEan13(1) } });
      expect(tx.productVariant.update).toHaveBeenCalledWith({ where: { id: 'P' }, data: { ean: internalEan13(2) } });
      const query = (prisma.product.findMany as jest.Mock).mock.calls[0][0];
      expect(query.where).toMatchObject({ tenantId: TENANT, deletedAt: null, id: { in: ['sem', 'com', 'grade'] } });
      expect(query.select.variants.where).toEqual({ isActive: true });
    });

    it('says so when every product already has a code', async () => {
      prisma.product = { ...tx.product, findMany: jest.fn().mockResolvedValue([{ id: 'com', ean: '7891234567895', variants: [] }]) };
      expect(await service.fill(TENANT, ['com'])).toEqual({ generated: 0, alreadyHad: 1 });
      expect(tx.internalBarcodeSequence.upsert).not.toHaveBeenCalled();
    });

    it('needs at least one product', async () => {
      await expect(service.fill(TENANT, [])).rejects.toThrow(new BadRequestException('Escolha ao menos um produto'));
    });
  });
});
