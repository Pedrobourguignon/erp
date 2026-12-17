import { MODULE_NOT_ENABLED_MESSAGES, type TenantModule } from '@erp/constants';
import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { PrismaService } from '../../database/prisma/prisma.service';
import { TENANT_MODULE_KEY } from '../decorators/module.decorator';
import { tenantHasModule } from '../tenant-modules/tenant-modules';

/**
 * Módulo não contratado é negado no servidor, mesmo que o papel tenha a
 * permissão (ARQUITETURA §6.3). Usar depois do JwtAuthGuard.
 */
@Injectable()
export class TenantModuleGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const module = this.reflector.getAllAndOverride<TenantModule | undefined>(TENANT_MODULE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!module) {return true;}

    const tenantId = context.switchToHttp().getRequest().user?.tenantId as string | undefined;
    if (tenantId && (await tenantHasModule(this.prisma, tenantId, module))) {return true;}
    throw new ForbiddenException(MODULE_NOT_ENABLED_MESSAGES[module]);
  }
}
