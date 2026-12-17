import { hasTenantModule, type TenantModule } from '@erp/constants';

import type { PrismaService } from '../../database/prisma/prisma.service';

/**
 * A empresa tem o módulo? Lido do banco a cada pedido — ligar ou desligar
 * (npm run tenant:modules) vale na hora, sem novo login. Quando a platform
 * existir, a resposta vem do token (`modules`, ARQUITETURA §6.1).
 */
export async function tenantHasModule(
  prisma: Pick<PrismaService, 'tenant'>,
  tenantId: string,
  module: TenantModule,
): Promise<boolean> {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { modules: true },
  });
  return hasTenantModule(tenant?.modules, module);
}
