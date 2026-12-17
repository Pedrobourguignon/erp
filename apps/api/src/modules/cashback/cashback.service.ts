import { MODULE_NOT_ENABLED_MESSAGES } from '@erp/constants';
import type { SaleReceiptCashback } from '@erp/shared-types';
import { calculateCashbackEarned, cashbackDates, maxCashbackRedemption } from '@erp/validators';
import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import type { CashbackCredit, CashbackMovementType, Prisma } from '@prisma/client';

import { tenantHasModule } from '../../common/tenant-modules/tenant-modules';
import { endOfDayInTz, startOfDayInTz, toLocalDateKey } from '../../common/utils/date-range.util';
import { formatBRL, subtractMoney, sumMoney, toCents, toMoney, type MoneyLike } from '../../common/utils/money.util';
import { PrismaService } from '../../database/prisma/prisma.service';

import { creditLeft, summarizeCredits } from './cashback-balance';

type Tx = Prisma.TransactionClient;

/** O pedido que mexe no cashback, com quem fez. */
export interface CashbackSale {
  tenantId: string;
  userId: string;
  customerId: string | null;
  orderId: string;
  orderNumber: string;
}

export interface CashbackRedemptionCheck {
  customerId?: string | null;
  amount: number;
  /** Produtos já com os descontos, sem frete. */
  productsTotal: number;
}

/**
 * A porta de entrada do cashback para os outros módulos (ADR 0013).
 *
 * Os métodos que recebem `tx` gravam dentro da transação da venda: cashback é
 * dinheiro, e um evento que falha depois da venda só deixaria uma linha no log.
 */
@Injectable()
export class CashbackService {
  constructor(private readonly prisma: PrismaService) {}

  /** Recusa o resgate antes de gravar a venda; nunca ajusta o valor em silêncio. */
  async assertRedeemable(tenantId: string, check: CashbackRedemptionCheck): Promise<void> {
    if (!(await tenantHasModule(this.prisma, tenantId, 'cashback'))) {
      throw new ForbiddenException(MODULE_NOT_ENABLED_MESSAGES.cashback);
    }
    if (!check.customerId) {
      throw new BadRequestException('Escolha o cliente para usar o cashback.');
    }
    const settings = await this.prisma.cashbackSettings.findUnique({ where: { tenantId } });
    if (!settings) {
      throw new BadRequestException('As regras do cashback ainda não foram configuradas.');
    }

    const now = new Date();
    const credits = await this.prisma.cashbackCredit.findMany({
      where: { tenantId, customerId: check.customerId, expiresAt: { gte: now } },
    });
    const { available } = summarizeCredits(credits, now);
    if (toCents(check.amount) > toCents(available)) {
      throw new BadRequestException(
        `O cliente tem ${formatBRL(available)} de cashback disponível, e a venda tenta usar ${formatBRL(check.amount)}.`,
      );
    }

    const minPayable = toMoney(settings.minPayableAmount);
    const maximum = maxCashbackRedemption({
      balance: available,
      productsTotal: check.productsTotal,
      minPayableAmount: minPayable,
      maxRedeemPercentage:
        settings.maxRedeemPercentage === null ? null : Number(settings.maxRedeemPercentage),
    });
    if (toCents(check.amount) > toCents(maximum)) {
      throw new BadRequestException(
        `Esta venda aceita até ${formatBRL(maximum)} de cashback: o cliente precisa pagar pelo menos ${formatBRL(minPayable)} nos produtos` +
          (settings.maxRedeemPercentage === null
            ? '.'
            : ` e o limite é de ${Number(settings.maxRedeemPercentage).toLocaleString('pt-BR')}% da venda.`),
      );
    }
  }

  /** Gasta o saldo, começando pelo que vence antes. */
  async redeem(tx: Tx, sale: CashbackSale, amount: number): Promise<void> {
    if (toCents(amount) <= 0 || !sale.customerId) {return;}
    const now = new Date();
    const credits = await tx.cashbackCredit.findMany({
      where: {
        tenantId: sale.tenantId,
        customerId: sale.customerId,
        availableAt: { lte: now },
        expiresAt: { gte: now },
      },
      orderBy: [{ expiresAt: 'asc' }, { createdAt: 'asc' }],
    });

    let missing = toMoney(amount);
    for (const credit of credits) {
      const used = Math.min(creditLeft(credit), missing);
      if (used <= 0) {continue;}
      await this.change(tx, credit, { redeemed: sumMoney([credit.redeemed, used]) });
      await this.record(tx, sale, credit, 'REDEEMED', used);
      missing = subtractMoney(missing, used);
    }
    if (missing > 0) {throw balanceChanged();}
  }

  /**
   * O crédito que a venda gera, quando ela se completa. `base`: o que o cliente
   * pagou pelos produtos, sem frete e sem o cashback usado.
   */
  async earn(tx: Tx, sale: CashbackSale & { createdAt: Date }, base: number): Promise<void> {
    if (!sale.customerId) {return;}
    if (!(await tenantHasModule(tx, sale.tenantId, 'cashback'))) {return;}
    const settings = await tx.cashbackSettings.findUnique({ where: { tenantId: sale.tenantId } });
    if (!settings?.isActive || !settings.activatedAt || sale.createdAt < settings.activatedAt) {return;}

    const percentage = Number(settings.percentage);
    const amount = calculateCashbackEarned(base, {
      percentage,
      minPurchaseAmount: toMoney(settings.minPurchaseAmount),
    });
    if (amount <= 0) {return;}

    const now = new Date();
    const dates = cashbackDates(toLocalDateKey(now), settings);
    const credit = await tx.cashbackCredit.create({
      data: {
        tenantId: sale.tenantId,
        customerId: sale.customerId,
        orderId: sale.orderId,
        orderNumber: sale.orderNumber,
        baseAmount: toMoney(base),
        percentage,
        amount,
        availableAt: settings.releaseDays > 0 ? startOfDayInTz(dates.availableOn) : now,
        expiresAt: endOfDayInTz(dates.expiresOn),
      },
    });
    await this.record(tx, sale, credit, 'EARNED', amount);
  }

  /** Venda cancelada ou estornada: o usado volta e o gerado que sobrou sai. */
  async undoSale(tx: Tx, sale: CashbackSale): Promise<void> {
    await this.restore(tx, sale);
    await this.resize(tx, sale, 0);
  }

  /**
   * Troca ou devolução de item. `restored`: parte do cashback usado que volta;
   * `base`: o que o cliente ficou pagando pelos produtos.
   */
  async adjustSale(tx: Tx, sale: CashbackSale, change: { restored: number; base: number }): Promise<void> {
    if (toCents(change.restored) > 0) {await this.restore(tx, sale, change.restored);}
    await this.resize(tx, sale, change.base);
  }

  /** O que a venda usou e gerou, para o recibo. */
  async findForReceipt(
    tenantId: string,
    orderId: string,
    redeemed: MoneyLike,
  ): Promise<SaleReceiptCashback | null> {
    const credit = await this.prisma.cashbackCredit.findFirst({ where: { tenantId, orderId } });
    const earned = toMoney(credit?.amount);
    const used = toMoney(redeemed);
    if (earned <= 0 && used <= 0) {return null;}
    return {
      redeemed: used,
      earned,
      availableAt: earned > 0 ? credit!.availableAt.toISOString() : null,
      expiresAt: earned > 0 ? credit!.expiresAt.toISOString() : null,
    };
  }

  // ─── Privados ───────────────────────────────────────────────────────────

  /** Devolve o cashback usado na venda para os créditos de onde saiu. */
  private async restore(tx: Tx, sale: CashbackSale, limit?: number): Promise<void> {
    const { tenantId, orderId } = sale;
    const movements = await tx.cashbackMovement.findMany({
      where: { tenantId, orderId, type: { in: ['REDEEMED', 'RESTORED'] } },
      include: { credit: true },
    });
    const used = new Map<string, { credit: CashbackCredit; amount: number }>();
    for (const { credit, type, amount } of movements) {
      const before = used.get(credit.id)?.amount ?? 0;
      const signed = type === 'REDEEMED' ? toMoney(amount) : -toMoney(amount);
      used.set(credit.id, { credit, amount: sumMoney([before, signed]) });
    }

    // Numa devolução parcial volta primeiro o que vence mais tarde.
    const entries = [...used.values()].sort(
      (a, b) => b.credit.expiresAt.getTime() - a.credit.expiresAt.getTime(),
    );
    let missing = limit === undefined ? Number.POSITIVE_INFINITY : toMoney(limit);
    for (const { credit, amount } of entries) {
      const back = Math.min(amount, missing);
      if (back <= 0) {continue;}
      const redeemed = subtractMoney(credit.redeemed, back);
      await this.change(tx, credit, { redeemed });
      await this.record(tx, sale, credit, 'RESTORED', back);

      // A compra que gerou este crédito já tinha sido devolvida: o que volta não é
      // mais do cliente, e o extrato precisa dizer isso.
      const gained = subtractMoney(creditLeft({ amount: credit.amount, redeemed }), creditLeft(credit));
      const revoked = subtractMoney(back, gained);
      if (revoked > 0) {
        const origin = { ...sale, orderId: credit.orderId, orderNumber: credit.orderNumber };
        await this.record(tx, origin, credit, 'REVOKED', revoked);
      }
      if (Number.isFinite(missing)) {missing = subtractMoney(missing, back);}
    }
  }

  /** Recalcula o crédito que a venda gerou. O que já foi gasto não vira dívida. */
  private async resize(tx: Tx, sale: CashbackSale, base: number): Promise<void> {
    const credit = await tx.cashbackCredit.findFirst({
      where: { tenantId: sale.tenantId, orderId: sale.orderId },
    });
    if (!credit) {return;}
    const amount = calculateCashbackEarned(base, {
      percentage: Number(credit.percentage),
      minPurchaseAmount: 0,
    });
    if (toCents(amount) === toCents(credit.amount)) {return;}

    await this.change(tx, credit, { amount, baseAmount: toMoney(base) });
    const difference = subtractMoney(
      creditLeft({ amount, redeemed: credit.redeemed }),
      creditLeft(credit),
    );
    if (difference !== 0) {
      await this.record(tx, sale, credit, difference > 0 ? 'EARNED' : 'REVOKED', Math.abs(difference));
    }
  }

  /** Só grava se ninguém mexeu no crédito desde a leitura: duas vendas não gastam o mesmo saldo. */
  private async change(
    tx: Tx,
    credit: CashbackCredit,
    data: Prisma.CashbackCreditUpdateManyMutationInput,
  ): Promise<void> {
    const { count } = await tx.cashbackCredit.updateMany({
      where: {
        id: credit.id,
        tenantId: credit.tenantId,
        amount: credit.amount,
        redeemed: credit.redeemed,
      },
      data,
    });
    if (count === 0) {throw balanceChanged();}
  }

  private async record(
    tx: Tx,
    sale: CashbackSale,
    credit: Pick<CashbackCredit, 'id' | 'customerId'>,
    type: CashbackMovementType,
    amount: number,
  ): Promise<void> {
    await tx.cashbackMovement.create({
      data: {
        tenantId: sale.tenantId,
        customerId: credit.customerId,
        creditId: credit.id,
        type,
        amount,
        orderId: sale.orderId,
        orderNumber: sale.orderNumber,
        createdById: sale.userId,
      },
    });
  }
}

function balanceChanged(): ConflictException {
  return new ConflictException(
    'O saldo de cashback do cliente mudou durante a operação. Confira o saldo e tente de novo.',
  );
}
