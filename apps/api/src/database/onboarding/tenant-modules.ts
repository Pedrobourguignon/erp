import { TENANT_MODULES, parseTenantModule, type TenantModule } from '@erp/constants';
import type { PrismaClient } from '@prisma/client';

/**
 * Liga e desliga módulos de uma empresa — tarefa do dono do HubScale, feita
 * pelo terminal como a criação da empresa, até existir a platform (§18, passo 3).
 */

export class TenantModulesError extends Error {}

export interface SetTenantModulesInput {
  /** Id do tenant ou CNPJ (com ou sem máscara). */
  tenant: string;
  enable?: string[];
  disable?: string[];
}

export interface TenantModulesResult {
  tenantId: string;
  name: string;
  modules: string[];
}

type Db = Pick<PrismaClient, 'tenant'>;

function parseAll(names: string[] = []): TenantModule[] {
  return names.map((name) => {
    const module = parseTenantModule(name);
    if (!module) {
      throw new TenantModulesError(
        `Módulo desconhecido: ${name.trim()}. Módulos: ${TENANT_MODULES.join(', ')}`,
      );
    }
    return module;
  });
}

export async function setTenantModules(
  prisma: Db,
  input: SetTenantModulesInput,
): Promise<TenantModulesResult> {
  const enable = parseAll(input.enable);
  const disable = parseAll(input.disable);
  const document = input.tenant.replace(/\D/g, '');

  const tenant = await prisma.tenant.findFirst({
    where: {
      deletedAt: null,
      OR: [{ id: input.tenant }, ...(document ? [{ document }] : [])],
    },
    select: { id: true, name: true, modules: true },
  });
  if (!tenant) {
    throw new TenantModulesError(`Empresa não encontrada: ${input.tenant}`);
  }

  if (enable.length === 0 && disable.length === 0) {
    return { tenantId: tenant.id, name: tenant.name, modules: tenant.modules };
  }

  const modules = [...new Set([...tenant.modules, ...enable])].filter(
    (module) => !disable.includes(module as TenantModule),
  );
  const updated = await prisma.tenant.update({
    where: { id: tenant.id },
    data: { modules },
    select: { id: true, name: true, modules: true },
  });
  return { tenantId: tenant.id, name: tenant.name, modules: updated.modules };
}
