import { NotFoundException } from '@nestjs/common';

import type { PrismaService } from '../../database/prisma/prisma.service';
import type { CustomersService } from '../crm/customers.service';

import { CashbackBalancesService } from './cashback-balances.service';
import type { CashbackSettingsService } from './cashback-settings.service';

const NOW = new Date('2026-12-10T12:00:00.000Z');
const day = (date: string) => new Date(`${date}T12:00:00.000Z`);

function credit(customerId: string, amount: number, over: Record<string, unknown> = {}) {
  return {
    customerId, amount, redeemed: 0, availableAt: day('2026-12-01'), expiresAt: day('2026-12-31'), ...over,
  };
}

describe('CashbackBalancesService', () => {
  const prisma = {
    cashbackCredit: { findMany: jest.fn() },
    cashbackMovement: { findMany: jest.fn(), count: jest.fn() },
  };
  const names: Record<string, string> = { a: 'Ana', b: 'Bruno', c: 'Élida' };
  const customers = {
    findContactsByIds: jest.fn(async (_tenant: string, ids: string[]) =>
      ids.filter((id) => names[id]).map((id) => ({ id, name: names[id], document: null, phone: null })),
    ),
  };
  const settings = { find: jest.fn(async () => ({ minPayableAmount: 50, maxRedeemPercentage: null, percentage: 5 })) };
  const service = new CashbackBalancesService(
    prisma as unknown as PrismaService,
    customers as unknown as CustomersService,
    settings as unknown as CashbackSettingsService,
  );

  beforeEach(() => {
    jest.useFakeTimers({ now: NOW });
    prisma.cashbackCredit.findMany.mockReset();
  });
  afterEach(() => jest.useRealTimers());

  it('separa disponível de a liberar, soma os totais e ordena pelo maior saldo', async () => {
    prisma.cashbackCredit.findMany.mockResolvedValue([
      credit('a', 10.1),
      credit('a', 5.2, { expiresAt: day('2026-12-20') }),
      credit('b', 40),
      credit('c', 8, { availableAt: day('2026-12-15') }),
      credit('b', 3, { redeemed: 3 }),
      credit('excluido', 99),
    ]);

    const result = await service.findAll('t1', {});

    expect(result.data.map((row) => [row.customer.name, row.available, row.pending])).toEqual([
      ['Bruno', 40, 0], ['Ana', 15.3, 0], ['Élida', 0, 8],
    ]);
    expect(result.data[1].nextExpirationAt).toBe('2026-12-20T12:00:00.000Z');
    expect(result.data[1].nextExpirationAmount).toBe(5.2);
    expect(result.data[2].nextReleaseAt).toBe('2026-12-15T12:00:00.000Z');
    expect(result.totals).toEqual({ available: 55.3, pending: 8 });
    expect(prisma.cashbackCredit.findMany.mock.calls[0][0].where).toEqual({ tenantId: 't1', expiresAt: { gte: NOW } });
  });

  it('pagina e mantém sem vencimento no fim', async () => {
    prisma.cashbackCredit.findMany.mockResolvedValue([
      credit('a', 1), credit('c', 8, { availableAt: day('2026-12-15') }), credit('b', 2, { expiresAt: day('2026-12-12') }),
    ]);
    const first = await service.findAll('t1', { sortBy: 'nextExpirationAt', page: 1, limit: 2 });
    const second = await service.findAll('t1', { sortBy: 'nextExpirationAt', page: 2, limit: 2 });
    expect(first.data.map((row) => row.customer.name)).toEqual(['Bruno', 'Ana']);
    expect(second.data.map((row) => row.customer.name)).toEqual(['Élida']);
    expect(first.meta).toMatchObject({ total: 3, totalPages: 2, hasMore: true });
  });

  it('cliente de outra empresa responde 404', async () => {
    await expect(service.findCustomer('t1', 'nao-existe')).rejects.toThrow(NotFoundException);
    await expect(service.findStatement('t1', 'nao-existe', {})).rejects.toThrow(NotFoundException);
  });

  it('cliente sem cashback tem saldo zero e as regras da venda', async () => {
    prisma.cashbackCredit.findMany.mockResolvedValue([]);
    await expect(service.findCustomer('t1', 'a')).resolves.toMatchObject({
      available: 0, pending: 0, nextExpirationAt: null, rules: { minPayableAmount: 50, maxRedeemPercentage: null },
    });
  });
});
