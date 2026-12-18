import type { CashbackSettings } from '@erp/shared-types';
import { Injectable } from '@nestjs/common';
import type { CashbackSettings as StoredSettings } from '@prisma/client';

import { toMoney } from '../../common/utils/money.util';
import { PrismaService } from '../../database/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

import { UpdateCashbackSettingsDto } from './dto/cashback-settings.dto';

/** O que a tela mostra antes da primeira gravação: sugestão, e desligado. */
const SUGGESTED: CashbackSettings = {
  configured: false,
  isActive: false,
  percentage: 5,
  releaseDays: 7,
  validityDays: 30,
  minPurchaseAmount: 0,
  minPayableAmount: 50,
  maxRedeemPercentage: null,
};

function present(settings: StoredSettings): CashbackSettings {
  return {
    configured: true,
    isActive: settings.isActive,
    percentage: Number(settings.percentage),
    releaseDays: settings.releaseDays,
    validityDays: settings.validityDays,
    minPurchaseAmount: toMoney(settings.minPurchaseAmount),
    minPayableAmount: toMoney(settings.minPayableAmount),
    maxRedeemPercentage:
      settings.maxRedeemPercentage === null ? null : Number(settings.maxRedeemPercentage),
  };
}

@Injectable()
export class CashbackSettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async find(tenantId: string): Promise<CashbackSettings> {
    const settings = await this.prisma.cashbackSettings.findUnique({ where: { tenantId } });
    return settings ? present(settings) : SUGGESTED;
  }

  async update(
    tenantId: string,
    userId: string,
    dto: UpdateCashbackSettingsDto,
  ): Promise<CashbackSettings> {
    const current = await this.prisma.cashbackSettings.findUnique({ where: { tenantId } });
    // Religar recomeça a contagem: pedido feito com o cashback desligado não gera.
    const restarts = dto.isActive && current?.isActive !== true;
    const activatedAt = restarts ? new Date() : (current?.activatedAt ?? null);
    const data = {
      isActive: dto.isActive,
      activatedAt,
      percentage: dto.percentage,
      releaseDays: dto.releaseDays,
      validityDays: dto.validityDays,
      minPurchaseAmount: dto.minPurchaseAmount,
      minPayableAmount: dto.minPayableAmount,
      maxRedeemPercentage: dto.maxRedeemPercentage ?? null,
    };
    const saved = await this.prisma.cashbackSettings.upsert({
      where: { tenantId },
      create: { tenantId, ...data },
      update: data,
    });

    const result = present(saved);
    await this.audit.record({
      tenantId,
      userId,
      entity: 'CashbackSettings',
      entityId: saved.id,
      action: current ? 'UPDATE' : 'CREATE',
      description: `Alterou as regras do cashback: ${result.isActive ? 'ligado' : 'desligado'}, ${result.percentage.toLocaleString('pt-BR')}%`,
      oldData: current ? { ...present(current) } : undefined,
      newData: { ...result },
    });
    return result;
  }
}
