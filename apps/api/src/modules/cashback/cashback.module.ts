import { Module } from '@nestjs/common';

import { AuditModule } from '../audit/audit.module';
import { CrmModule } from '../crm/crm.module';

import { CashbackBalancesService } from './cashback-balances.service';
import { CashbackSettingsService } from './cashback-settings.service';
import { CashbackController } from './cashback.controller';
import { CashbackService } from './cashback.service';

@Module({
  imports: [AuditModule, CrmModule],
  controllers: [CashbackController],
  providers: [CashbackService, CashbackSettingsService, CashbackBalancesService],
  // Só o serviço público: pedidos e recibo falam com o cashback por ele.
  exports: [CashbackService],
})
export class CashbackModule {}
