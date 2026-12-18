import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';

import { TENANT, fakeCashbackDb } from '../../../test/helpers/fake-cashback-db';
import { sumMoney } from '../../common/utils/money.util';
import type { PrismaService } from '../../database/prisma/prisma.service';

import { creditLeft } from './cashback-balance';
import { CashbackService } from './cashback.service';


const NOW = new Date('2026-12-01T15:00:00.000Z');

describe('CashbackService', () => {
  let fake: ReturnType<typeof fakeCashbackDb>;
  let service: CashbackService;
  let tx: never;

  beforeEach(() => {
    jest.useFakeTimers({ now: NOW });
    fake = fakeCashbackDb();
    service = new CashbackService(fake.db as unknown as PrismaService);
    tx = fake.db as never;
  });
  afterEach(() => {
    // Em todo cenário, o extrato fecha com o saldo.
    expect(fake.statementBalance()).toBe(sumMoney(fake.credits.map(creditLeft)));
    jest.useRealTimers();
  });

  const sale = (orderId: string, customerId: string | null = 'customer-1') => ({
    tenantId: TENANT,
    userId: 'user-1',
    customerId,
    orderId,
    orderNumber: orderId.toUpperCase(),
  });
  const typesOf = (orderId: string) =>
    fake.movements.filter((m) => m.orderId === orderId).map((m) => [m.type, m.amount]);

  describe('earn', () => {
    const earn = (base: number, over: Record<string, unknown> = {}) =>
      service.earn(tx, { ...sale('venda'), createdAt: NOW, ...over }, base);

    it('libera depois do prazo de devolução e vence no fim do último dia, no fuso da loja', async () => {
      await earn(100);

      expect(fake.credits).toHaveLength(1);
      expect(fake.credits[0]).toMatchObject({ amount: 10, percentage: 10, baseAmount: 100 });
      expect(fake.credits[0].availableAt.toISOString()).toBe('2026-12-09T03:00:00.000Z');
      expect(fake.credits[0].expiresAt.toISOString()).toBe('2027-01-09T02:59:59.999Z');
    });

    it('depois das 21h ainda é o mesmo dia para a loja', async () => {
      jest.setSystemTime(new Date('2026-12-02T02:30:00.000Z'));
      await earn(100);
      expect(fake.credits[0].availableAt.toISOString()).toBe('2026-12-09T03:00:00.000Z');
    });

    it('sem prazo de devolução libera na hora', async () => {
      fake.state.settings!.releaseDays = 0;
      await earn(100);
      expect(fake.credits[0].availableAt).toEqual(NOW);
      expect(fake.credits[0].expiresAt.toISOString()).toBe('2027-01-01T02:59:59.999Z');
    });

    it.each([
      ['venda sem cliente', () => undefined, { customerId: null }],
      ['módulo não contratado', () => { fake.state.modules = []; }, {}],
      ['cashback desligado', () => { fake.state.settings!.isActive = false; }, {}],
      ['nunca configurado', () => { fake.state.settings = null; }, {}],
      ['pedido anterior à ativação', () => { fake.state.settings!.activatedAt = NOW; }, { createdAt: new Date('2026-11-30T00:00:00.000Z') }],
      ['compra abaixo da mínima', () => { fake.state.settings!.minPurchaseAmount = 100.01; }, {}],
    ])('não gera: %s', async (_name, arrange, over) => {
      arrange();
      await earn(100, over);
      expect(fake.credits).toHaveLength(0);
      expect(fake.movements).toHaveLength(0);
    });
  });

  describe('assertRedeemable', () => {
    const check = (amount: number, productsTotal = 100, customerId: string | null = 'customer-1') =>
      service.assertRedeemable(TENANT, { customerId, amount, productsTotal });

    it('aceita até o máximo e recusa um centavo a mais', async () => {
      fake.addCredit({ amount: 100 });
      await expect(check(50)).resolves.toBeUndefined();
      await expect(check(50.01)).rejects.toThrow(/aceita até R\$\s50,00/);
    });

    it('recusa acima do saldo dizendo quanto há', async () => {
      fake.addCredit({ amount: 10 });
      await expect(check(10.01)).rejects.toThrow(/tem R\$\s10,00 de cashback disponível/);
    });

    it('não conta crédito a liberar, vencido, de outro cliente nem de outra empresa', async () => {
      fake.addCredit({ amount: 10, availableAt: new Date('2026-12-02T03:00:00.000Z') });
      fake.addCredit({ amount: 10, expiresAt: new Date('2026-11-30T03:00:00.000Z') });
      fake.addCredit({ amount: 10, customerId: 'customer-2' });
      fake.addCredit({ amount: 10, tenantId: 'tenant-2' });
      await expect(check(1)).rejects.toThrow(BadRequestException);
    });

    it('respeita o teto em porcentagem', async () => {
      fake.addCredit({ amount: 100 });
      fake.state.settings!.maxRedeemPercentage = 20;
      await expect(check(20)).resolves.toBeUndefined();
      await expect(check(20.01)).rejects.toThrow('20% da venda');
    });

    it('recusa sem cliente, sem módulo e sem configuração', async () => {
      await expect(check(1, 100, null)).rejects.toThrow('Escolha o cliente');
      fake.state.settings = null;
      await expect(check(1)).rejects.toThrow('não foram configuradas');
      fake.state.modules = [];
      await expect(check(1)).rejects.toThrow(ForbiddenException);
    });

    it('com o cashback desligado, o saldo que já existe continua valendo', async () => {
      fake.addCredit({ amount: 10 });
      fake.state.settings!.isActive = false;
      await expect(check(10)).resolves.toBeUndefined();
    });
  });

  describe('redeem', () => {
    it('gasta primeiro o que vence antes', async () => {
      const later = fake.addCredit({ amount: 10, expiresAt: new Date('2027-03-01T00:00:00.000Z') });
      const sooner = fake.addCredit({ amount: 10, expiresAt: new Date('2027-01-01T00:00:00.000Z') });

      await service.redeem(tx, sale('venda'), 12.5);

      expect(sooner.redeemed).toBe(10);
      expect(later.redeemed).toBe(2.5);
      expect(typesOf('venda')).toEqual([['REDEEMED', 10], ['REDEEMED', 2.5]]);
    });

    it('recusa quando o saldo já não cobre', async () => {
      await expect(service.redeem(tx, sale('venda'), 1)).rejects.toThrow(ConflictException);
    });

    it('recusa quando outra venda gastou o mesmo crédito entre a leitura e a gravação', async () => {
      fake.addCredit({ amount: 10 });
      fake.db.cashbackCredit.updateMany.mockResolvedValueOnce({ count: 0 });
      await expect(service.redeem(tx, sale('venda'), 10)).rejects.toThrow(ConflictException);
    });
  });

  describe('undoSale', () => {
    it('devolve o usado ao crédito de origem e retira o gerado', async () => {
      const credit = fake.addCredit({ amount: 10 });
      await service.redeem(tx, sale('venda'), 8);
      await service.earn(tx, { ...sale('venda'), createdAt: NOW }, 92);

      await service.undoSale(tx, sale('venda'));

      expect(credit.redeemed).toBe(0);
      expect(fake.credits[1].amount).toBe(0);
      expect(typesOf('venda')).toEqual([
        ['REDEEMED', 8], ['EARNED', 9.2], ['RESTORED', 8], ['REVOKED', 9.2],
      ]);
    });

    it('o gerado que já foi gasto não vira saldo negativo', async () => {
      const credit = fake.addCredit({ amount: 10, orderId: 'compra' });
      await service.redeem(tx, sale('venda'), 7);

      await service.undoSale(tx, sale('compra'));

      expect(creditLeft(credit)).toBe(0);
      expect(typesOf('compra')).toEqual([['EARNED', 10], ['REVOKED', 3]]);
    });

    it('cashback de uma compra já estornada não volta ao desfazer a venda que o usou', async () => {
      const credit = fake.addCredit({ amount: 10, orderId: 'compra' });
      await service.redeem(tx, sale('venda'), 7);
      await service.undoSale(tx, sale('compra'));

      await service.undoSale(tx, sale('venda'));

      expect(creditLeft(credit)).toBe(0);
    });

    it('desfazer duas vezes não devolve em dobro', async () => {
      const credit = fake.addCredit({ amount: 10 });
      await service.redeem(tx, sale('venda'), 8);
      await service.undoSale(tx, sale('venda'));
      await service.undoSale(tx, sale('venda'));
      expect(credit.redeemed).toBe(0);
    });

    it('funciona mesmo depois de a empresa cancelar o módulo', async () => {
      const credit = fake.addCredit({ amount: 10 });
      await service.redeem(tx, sale('venda'), 8);
      fake.state.modules = [];
      await service.undoSale(tx, sale('venda'));
      expect(credit.redeemed).toBe(0);
    });
  });

  describe('adjustSale', () => {
    it('devolução parcial: volta parte do usado e o crédito encolhe com a base', async () => {
      const credit = fake.addCredit({ amount: 30 });
      await service.redeem(tx, sale('venda'), 30);
      await service.earn(tx, { ...sale('venda'), createdAt: NOW }, 150);

      await service.adjustSale(tx, sale('venda'), { restored: 15, base: 75 });

      expect(credit.redeemed).toBe(15);
      expect(fake.credits[1].amount).toBe(7.5);
    });

    it('devolver o resto depois de uma parcial devolve só o que faltava', async () => {
      const credit = fake.addCredit({ amount: 30 });
      await service.redeem(tx, sale('venda'), 30);
      await service.adjustSale(tx, sale('venda'), { restored: 15, base: 75 });
      await service.undoSale(tx, sale('venda'));
      expect(credit.redeemed).toBe(0);
    });

    it('reduzir e aumentar a compra não recria o que já foi gasto', async () => {
      const credit = fake.addCredit({ amount: 10, orderId: 'compra' });
      await service.redeem(tx, sale('venda'), 10);
      await service.adjustSale(tx, sale('compra'), { restored: 0, base: 50 });
      await service.adjustSale(tx, sale('compra'), { restored: 0, base: 100 });
      expect(creditLeft(credit)).toBe(0);
    });

    it('troca sem diferença não mexe no extrato', async () => {
      fake.addCredit({ amount: 10, orderId: 'compra' });
      await service.adjustSale(tx, sale('compra'), { restored: 0, base: 100 });
      expect(typesOf('compra')).toEqual([['EARNED', 10]]);
    });
  });

  describe('findForReceipt', () => {
    it('junta o usado e o gerado, e é nulo quando não houve cashback', async () => {
      fake.addCredit({ amount: 10, orderId: 'compra' });
      await expect(service.findForReceipt(TENANT, 'compra', 5)).resolves.toEqual({
        redeemed: 5,
        earned: 10,
        availableAt: '2026-01-01T00:00:00.000Z',
        expiresAt: '2099-01-01T00:00:00.000Z',
      });
      await expect(service.findForReceipt(TENANT, 'outra', 0)).resolves.toBeNull();
    });
  });
});
