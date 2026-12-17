import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import type { PrismaService } from '../../database/prisma/prisma.service';
import type { AuditService } from '../audit/audit.service';

import { CashbackSettingsService } from './cashback-settings.service';
import { UpdateCashbackSettingsDto } from './dto/cashback-settings.dto';

const VALID = {
  isActive: true,
  percentage: 5,
  releaseDays: 7,
  validityDays: 30,
  minPurchaseAmount: 0,
  minPayableAmount: 50,
  maxRedeemPercentage: null,
};

describe('UpdateCashbackSettingsDto', () => {
  const invalidFields = async (over: Record<string, unknown>) =>
    (await validate(plainToInstance(UpdateCashbackSettingsDto, { ...VALID, ...over }))).map((e) => e.property);

  it('aceita regras válidas, com e sem teto', async () => {
    expect(await invalidFields({})).toEqual([]);
    expect(await invalidFields({ maxRedeemPercentage: 50 })).toEqual([]);
    expect(await invalidFields({ maxRedeemPercentage: undefined })).toEqual([]);
    expect(await invalidFields({ releaseDays: 0 })).toEqual([]);
  });

  it.each([
    ['percentage', 0], ['percentage', 100.01], ['percentage', 5.555], ['percentage', undefined], ['percentage', NaN],
    ['releaseDays', -1], ['releaseDays', 1.5], ['releaseDays', 366],
    ['validityDays', 0], ['validityDays', 3651],
    ['minPurchaseAmount', -0.01], ['minPurchaseAmount', 1e12],
    ['minPayableAmount', 0], ['minPayableAmount', -1], ['minPayableAmount', null],
    ['maxRedeemPercentage', 0], ['maxRedeemPercentage', 101],
  ])('recusa %s = %s', async (field, value) => {
    expect(await invalidFields({ [field]: value })).toEqual([field]);
  });
});

describe('CashbackSettingsService', () => {
  const prisma = { cashbackSettings: { findUnique: jest.fn(), upsert: jest.fn() } };
  const audit = { record: jest.fn() };
  const service = new CashbackSettingsService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.cashbackSettings.upsert.mockImplementation(async ({ update }) => ({ id: 'set-1', ...update }));
  });

  it('antes de configurar, sugere valores e responde desligado', async () => {
    prisma.cashbackSettings.findUnique.mockResolvedValue(null);
    await expect(service.find('t1')).resolves.toMatchObject({ configured: false, isActive: false });
    expect(prisma.cashbackSettings.findUnique).toHaveBeenCalledWith({ where: { tenantId: 't1' } });
  });

  it('marca a ativação ao ligar, mantém ao editar e recomeça ao religar', async () => {
    const since = new Date('2026-01-01T00:00:00.000Z');
    const activatedAt = () => prisma.cashbackSettings.upsert.mock.calls.at(-1)![0].update.activatedAt;

    prisma.cashbackSettings.findUnique.mockResolvedValue(null);
    await service.update('t1', 'u1', VALID);
    expect(activatedAt()).toBeInstanceOf(Date);

    prisma.cashbackSettings.findUnique.mockResolvedValue({ ...VALID, id: 'set-1', activatedAt: since });
    await service.update('t1', 'u1', { ...VALID, percentage: 8 });
    expect(activatedAt()).toBe(since);

    prisma.cashbackSettings.findUnique.mockResolvedValue({ ...VALID, id: 'set-1', isActive: false, activatedAt: since });
    await service.update('t1', 'u1', VALID);
    expect(activatedAt().getTime()).toBeGreaterThan(since.getTime());
  });

  it('grava só na própria empresa e deixa rastro de quem mudou', async () => {
    prisma.cashbackSettings.findUnique.mockResolvedValue(null);
    await service.update('t1', 'u1', VALID);
    expect(prisma.cashbackSettings.upsert.mock.calls[0][0].where).toEqual({ tenantId: 't1' });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't1', userId: 'u1', action: 'CREATE', entity: 'CashbackSettings' }),
    );
  });
});
