import { Body, Controller, Get, Param, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { RequireTenantModule } from '../../common/decorators/module.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { CurrentTenant, CurrentUser } from '../../common/decorators/tenant.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { TenantModuleGuard } from '../../common/guards/tenant-module.guard';

import { CashbackBalancesService } from './cashback-balances.service';
import { CashbackSettingsService } from './cashback-settings.service';
import { CashbackBalanceQueryDto, CashbackPageDto } from './dto/cashback-query.dto';
import { UpdateCashbackSettingsDto } from './dto/cashback-settings.dto';

@ApiTags('Cashback')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, TenantModuleGuard, PermissionsGuard)
@RequireTenantModule('cashback')
@Controller('cashback')
export class CashbackController {
  constructor(
    private readonly settings: CashbackSettingsService,
    private readonly balances: CashbackBalancesService,
  ) {}

  @Get('settings')
  @RequirePermissions('cashback:read')
  @ApiOperation({ summary: 'Cashback rules of the company' })
  async findSettings(@CurrentTenant() tenantId: string) {
    return { success: true, data: await this.settings.find(tenantId) };
  }

  @Put('settings')
  @RequirePermissions('cashback:manage')
  @ApiOperation({ summary: 'Save the cashback rules' })
  async updateSettings(
    @CurrentTenant() tenantId: string,
    @CurrentUser() userId: string,
    @Body() dto: UpdateCashbackSettingsDto,
  ) {
    return { success: true, data: await this.settings.update(tenantId, userId, dto) };
  }

  @Get('balances')
  @RequirePermissions('cashback:read', 'customers:read')
  @ApiOperation({ summary: 'Customers with cashback, available or waiting for release' })
  async findBalances(@CurrentTenant() tenantId: string, @Query() query: CashbackBalanceQueryDto) {
    return this.balances.findAll(tenantId, query);
  }

  @Get('customers/:customerId')
  @RequirePermissions('cashback:read', 'customers:read')
  @ApiOperation({ summary: 'Cashback of one customer and the redemption rules' })
  async findCustomer(@CurrentTenant() tenantId: string, @Param('customerId') customerId: string) {
    return { success: true, data: await this.balances.findCustomer(tenantId, customerId) };
  }

  @Get('customers/:customerId/statement')
  @RequirePermissions('cashback:read', 'customers:read')
  @ApiOperation({ summary: 'Cashback statement of one customer' })
  async findStatement(
    @CurrentTenant() tenantId: string,
    @Param('customerId') customerId: string,
    @Query() query: CashbackPageDto,
  ) {
    return this.balances.findStatement(tenantId, customerId, query);
  }
}
