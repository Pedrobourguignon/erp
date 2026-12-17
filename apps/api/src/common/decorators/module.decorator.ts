import type { TenantModule } from '@erp/constants';
import { SetMetadata } from '@nestjs/common';

export const TENANT_MODULE_KEY = 'tenantModule';

/** Rota de um módulo contratado: sem ele a empresa recebe 403 (TenantModuleGuard). */
export const RequireTenantModule = (module: TenantModule) => SetMetadata(TENANT_MODULE_KEY, module);
