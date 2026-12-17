/**
 * Banco de mentira, com estado, para testar saldo e extrato de ponta a ponta.
 * Só imita as consultas que o módulo de cashback faz. Usado nos specs.
 */

interface Credit {
  id: string;
  tenantId: string;
  customerId: string;
  orderId: string;
  orderNumber: string;
  baseAmount: number;
  percentage: number;
  amount: number;
  redeemed: number;
  availableAt: Date;
  expiresAt: Date;
  createdAt: Date;
}

interface Movement {
  tenantId: string;
  customerId: string;
  creditId: string;
  type: string;
  amount: number;
  orderId: string;
  orderNumber: string;
}

type Where = Record<string, unknown>;

function matches(row: object, where: Where): boolean {
  return Object.entries(where).every(([key, wanted]) => {
    const value = (row as Record<string, unknown>)[key];
    if (wanted instanceof Date || wanted === null || typeof wanted !== 'object') {return value === wanted;}
    const filter = wanted as { gte?: Date; lte?: Date; in?: unknown[] };
    if (filter.in) {return filter.in.includes(value);}
    if (filter.gte && (value as Date) < filter.gte) {return false;}
    if (filter.lte && (value as Date) > filter.lte) {return false;}
    return true;
  });
}

export const TENANT = 'tenant-1';

export function fakeCashbackDb() {
  const credits: Credit[] = [];
  const movements: Movement[] = [];
  const state = {
    modules: ['cashback'] as string[],
    settings: {
      isActive: true,
      activatedAt: new Date('2026-01-01T00:00:00.000Z'),
      percentage: 10,
      releaseDays: 7,
      validityDays: 30,
      minPurchaseAmount: 0,
      minPayableAmount: 50,
      maxRedeemPercentage: null as number | null,
    } as Record<string, unknown> | null,
  };
  const copy = <T extends object>(row: T): T => ({ ...row });

  const db = {
    tenant: { findUnique: jest.fn(async () => ({ modules: state.modules })) },
    cashbackSettings: { findUnique: jest.fn(async () => state.settings) },
    cashbackCredit: {
      findMany: jest.fn(async ({ where }: { where: Where }) =>
        credits
          .filter((credit) => matches(credit, where))
          .sort((a, b) => a.expiresAt.getTime() - b.expiresAt.getTime())
          .map(copy),
      ),
      findFirst: jest.fn(async ({ where }: { where: Where }) => {
        const found = credits.find((credit) => matches(credit, where));
        return found ? copy(found) : null;
      }),
      create: jest.fn(async ({ data }: { data: Omit<Credit, 'id' | 'redeemed' | 'createdAt'> }) => {
        const credit = { redeemed: 0, createdAt: new Date(), id: `credit-${credits.length + 1}`, ...data };
        credits.push(credit);
        return copy(credit);
      }),
      updateMany: jest.fn(async ({ where, data }: { where: Where; data: Partial<Credit> }) => {
        const found = credits.filter((credit) => matches(credit, where));
        found.forEach((credit) => Object.assign(credit, data));
        return { count: found.length };
      }),
    },
    cashbackMovement: {
      create: jest.fn(async ({ data }: { data: Movement }) => {
        movements.push(data);
        return data;
      }),
      findMany: jest.fn(async ({ where }: { where: Where }) =>
        movements
          .filter((movement) => matches(movement, where))
          .map((movement) => ({
            ...movement,
            credit: copy(credits.find((credit) => credit.id === movement.creditId)!),
          })),
      ),
    },
  };

  function addCredit(overrides: Partial<Credit> = {}): Credit {
    const credit: Credit = {
      id: `credit-${credits.length + 1}`,
      tenantId: TENANT,
      customerId: 'customer-1',
      orderId: `origin-${credits.length + 1}`,
      orderNumber: `PED-ORIGEM-${credits.length + 1}`,
      baseAmount: 100,
      percentage: 10,
      amount: 10,
      redeemed: 0,
      availableAt: new Date('2026-01-01T00:00:00.000Z'),
      expiresAt: new Date('2099-01-01T00:00:00.000Z'),
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      ...overrides,
    };
    credits.push(credit);
    movements.push({
      tenantId: credit.tenantId,
      customerId: credit.customerId,
      creditId: credit.id,
      type: 'EARNED',
      amount: credit.amount,
      orderId: credit.orderId,
      orderNumber: credit.orderNumber,
    });
    return credit;
  }

  /** Entradas menos saídas do extrato: tem que bater com o que sobra nos créditos. */
  function statementBalance(): number {
    const signs: Record<string, number> = { EARNED: 1, RESTORED: 1, REDEEMED: -1, REVOKED: -1 };
    const cents = movements.reduce((sum, m) => sum + signs[m.type] * Math.round(m.amount * 100), 0);
    return cents / 100;
  }

  return { db, state, credits, movements, addCredit, statementBalance };
}
