import type {
  CashbackBalanceRow,
  CashbackCustomerSummary,
  CashbackStatementEntry,
  CashbackTotals,
} from '@erp/shared-types';
import { Injectable, NotFoundException } from '@nestjs/common';

import { sumMoney, toMoney } from '../../common/utils/money.util';
import { buildPaginatedResponse, type PaginatedResponse } from '../../common/utils/pagination';
import { PrismaService } from '../../database/prisma/prisma.service';
import { CustomersService } from '../crm/customers.service';

import { creditLeft, summarizeCredits, type CashbackBalance, type CreditLike } from './cashback-balance';
import { CashbackSettingsService } from './cashback-settings.service';
import type { CashbackBalanceQueryDto, CashbackBalanceSort, CashbackPageDto } from './dto/cashback-query.dto';

const CREDIT_FIELDS = {
  customerId: true,
  amount: true,
  redeemed: true,
  availableAt: true,
  expiresAt: true,
} as const;

function presentBalance(balance: CashbackBalance) {
  return {
    available: balance.available,
    pending: balance.pending,
    nextExpirationAt: balance.nextExpirationAt?.toISOString() ?? null,
    nextExpirationAmount: balance.nextExpirationAmount,
    nextReleaseAt: balance.nextReleaseAt?.toISOString() ?? null,
  };
}

/** Sem data de vencimento fica sempre no fim, em qualquer sentido. */
function compare(a: CashbackBalanceRow, b: CashbackBalanceRow, by: CashbackBalanceSort, sign: number) {
  const byName = a.customer.name.localeCompare(b.customer.name, 'pt-BR');
  if (by === 'name') {return sign * byName;}
  if (by === 'nextExpirationAt') {
    if (!a.nextExpirationAt || !b.nextExpirationAt) {
      return Number(!a.nextExpirationAt) - Number(!b.nextExpirationAt) || byName;
    }
    return sign * a.nextExpirationAt.localeCompare(b.nextExpirationAt) || byName;
  }
  return sign * (a[by] - b[by]) || byName;
}

@Injectable()
export class CashbackBalancesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly customers: CustomersService,
    private readonly settings: CashbackSettingsService,
  ) {}

  async findAll(
    tenantId: string,
    query: CashbackBalanceQueryDto,
  ): Promise<PaginatedResponse<CashbackBalanceRow> & { totals: CashbackTotals }> {
    const now = new Date();
    const credits = await this.prisma.cashbackCredit.findMany({
      where: { tenantId, expiresAt: { gte: now } },
      select: CREDIT_FIELDS,
    });

    const byCustomer = new Map<string, CreditLike[]>();
    for (const credit of credits) {
      if (creditLeft(credit) <= 0) {continue;}
      byCustomer.set(credit.customerId, [...(byCustomer.get(credit.customerId) ?? []), credit]);
    }

    // O nome é do CRM: o serviço dele filtra a busca e os clientes excluídos.
    const contacts = await this.customers.findContactsByIds(
      tenantId,
      [...byCustomer.keys()],
      query.search,
    );
    const sortBy = query.sortBy ?? 'available';
    const sortOrder = query.sortOrder ?? (sortBy === 'name' || sortBy === 'nextExpirationAt' ? 'asc' : 'desc');
    const rows = contacts
      .map((customer) => ({
        customer,
        ...presentBalance(summarizeCredits(byCustomer.get(customer.id) ?? [], now)),
      }))
      .sort((a, b) => compare(a, b, sortBy, sortOrder === 'asc' ? 1 : -1));

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    return {
      ...buildPaginatedResponse(rows.slice((page - 1) * limit, page * limit), rows.length, {
        page,
        limit,
        sortBy,
        sortOrder,
      }),
      totals: {
        available: sumMoney(rows.map((row) => row.available)),
        pending: sumMoney(rows.map((row) => row.pending)),
      },
    };
  }

  async findCustomer(tenantId: string, customerId: string): Promise<CashbackCustomerSummary> {
    const customer = await this.customerOf(tenantId, customerId);
    const credits = await this.prisma.cashbackCredit.findMany({
      where: { tenantId, customerId, expiresAt: { gte: new Date() } },
      select: CREDIT_FIELDS,
    });
    const { minPayableAmount, maxRedeemPercentage } = await this.settings.find(tenantId);
    return {
      customer,
      ...presentBalance(summarizeCredits(credits, new Date())),
      rules: { minPayableAmount, maxRedeemPercentage },
    };
  }

  async findStatement(
    tenantId: string,
    customerId: string,
    query: CashbackPageDto,
  ): Promise<PaginatedResponse<CashbackStatementEntry>> {
    await this.customerOf(tenantId, customerId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where = { tenantId, customerId };
    const [movements, total] = await Promise.all([
      this.prisma.cashbackMovement.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          type: true,
          amount: true,
          orderId: true,
          orderNumber: true,
          createdAt: true,
          credit: { select: { amount: true, redeemed: true, availableAt: true, expiresAt: true } },
        },
      }),
      this.prisma.cashbackMovement.count({ where }),
    ]);

    return buildPaginatedResponse(
      movements.map(({ credit, ...movement }) => ({
        ...movement,
        amount: toMoney(movement.amount),
        createdAt: movement.createdAt.toISOString(),
        creditLeft: creditLeft(credit),
        availableAt: credit.availableAt.toISOString(),
        expiresAt: credit.expiresAt.toISOString(),
      })),
      total,
      { page, limit, sortOrder: 'desc' },
    );
  }

  private async customerOf(tenantId: string, customerId: string) {
    const [customer] = await this.customers.findContactsByIds(tenantId, [customerId]);
    if (!customer) {throw new NotFoundException('Cliente não encontrado');}
    return customer;
  }
}
