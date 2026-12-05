import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { LabelQueueService, MAX_QUEUE_ITEMS } from './label-queue.service';
import { PrismaService } from '../../../database/prisma/prisma.service';

/**
 * Fila de impressão: o caixa ou o estoquista põe, quem cuida das etiquetas
 * imprime tudo de uma vez e tira da fila. É da empresa, não do computador.
 */

const TENANT = 'tenant-uuid-001';

describe('LabelQueueService', () => {
  let service: LabelQueueService;
  let tx: { labelQueueItem: { upsert: jest.Mock } };
  let prisma: {
    labelQueueItem: { findMany: jest.Mock; count: jest.Mock; deleteMany: jest.Mock };
    product: { findMany: jest.Mock };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    tx = { labelQueueItem: { upsert: jest.fn().mockResolvedValue({}) } };
    prisma = {
      labelQueueItem: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
      product: {
        findMany: jest.fn().mockResolvedValue([{ id: 'p-1', variants: [{ id: 'v-m' }] }, { id: 'p-2', variants: [] }]),
      },
      $transaction: jest.fn().mockImplementation((fn) => fn(tx)),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [LabelQueueService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get(LabelQueueService);
  });

  it('lists the queue of the tenant, oldest first', async () => {
    prisma.labelQueueItem.findMany.mockResolvedValue([
      { itemKey: 'p-1:v-m', productId: 'p-1', variantId: 'v-m', quantity: 3, createdAt: new Date('2026-12-05T12:00:00Z') },
    ]);

    const result = await service.list(TENANT);

    expect(result).toEqual([
      { key: 'p-1:v-m', productId: 'p-1', variantId: 'v-m', quantity: 3, createdAt: '2026-12-05T12:00:00.000Z' },
    ]);
    expect(prisma.labelQueueItem.findMany.mock.calls[0][0]).toMatchObject({
      where: { tenantId: TENANT },
      orderBy: { createdAt: 'asc' },
    });
  });

  it('adds to what is already queued instead of duplicating the line', async () => {
    await service.add(TENANT, 'user-1', { items: [{ productId: 'p-1', variantId: 'v-m', quantity: 2 }, { productId: 'p-2', quantity: 1 }] });

    expect(tx.labelQueueItem.upsert).toHaveBeenCalledWith({
      where: { tenantId_itemKey: { tenantId: TENANT, itemKey: 'p-1:v-m' } },
      create: { tenantId: TENANT, itemKey: 'p-1:v-m', productId: 'p-1', variantId: 'v-m', quantity: 2, createdById: 'user-1' },
      update: { quantity: { increment: 2 } },
    });
    expect(tx.labelQueueItem.upsert.mock.calls[1][0].create).toMatchObject({ itemKey: 'p-2', variantId: null });
  });

  it('merges repeated lines of the same request', async () => {
    await service.add(TENANT, 'user-1', { items: [{ productId: 'p-2', quantity: 1 }, { productId: 'p-2', quantity: 4 }] });

    expect(tx.labelQueueItem.upsert).toHaveBeenCalledTimes(1);
    expect(tx.labelQueueItem.upsert.mock.calls[0][0].update).toEqual({ quantity: { increment: 5 } });
  });

  it('refuses a product of another tenant, or a variant of another product', async () => {
    await expect(service.add(TENANT, 'u', { items: [{ productId: 'alheio', quantity: 1 }] })).rejects.toThrow(
      new BadRequestException('Um dos produtos não existe ou foi excluído'),
    );
    await expect(service.add(TENANT, 'u', { items: [{ productId: 'p-2', variantId: 'v-m', quantity: 1 }] })).rejects.toThrow(
      new BadRequestException('Uma das variações não é do produto informado'),
    );
    expect(prisma.product.findMany.mock.calls[0][0].where).toMatchObject({ tenantId: TENANT, deletedAt: null });
    expect(tx.labelQueueItem.upsert).not.toHaveBeenCalled();
  });

  it('keeps the queue within what one print takes', async () => {
    // 499 na fila, nenhuma das duas linhas novas está lá: passaria de 500.
    prisma.labelQueueItem.count.mockResolvedValueOnce(MAX_QUEUE_ITEMS - 1).mockResolvedValueOnce(0);
    const two = { items: [{ productId: 'p-2', quantity: 1 }, { productId: 'p-1', quantity: 1 }] };

    await expect(service.add(TENANT, 'u', two)).rejects.toThrow(
      new BadRequestException(`A fila passaria de ${MAX_QUEUE_ITEMS} itens. Imprima ou esvazie a fila antes de pôr mais.`),
    );
  });

  it('a line already queued does not count against the limit', async () => {
    prisma.labelQueueItem.count.mockResolvedValueOnce(MAX_QUEUE_ITEMS).mockResolvedValueOnce(1);

    await service.add(TENANT, 'u', { items: [{ productId: 'p-2', quantity: 1 }] });

    expect(tx.labelQueueItem.upsert).toHaveBeenCalledTimes(1);
  });

  it('removes the printed lines, or everything, only in the tenant', async () => {
    expect(await service.remove(TENANT, ['p-1:v-m', 'p-2'])).toEqual({ removed: 2 });
    expect(prisma.labelQueueItem.deleteMany).toHaveBeenLastCalledWith({ where: { tenantId: TENANT, itemKey: { in: ['p-1:v-m', 'p-2'] } } });

    await service.remove(TENANT);
    expect(prisma.labelQueueItem.deleteMany).toHaveBeenLastCalledWith({ where: { tenantId: TENANT } });
  });
});
