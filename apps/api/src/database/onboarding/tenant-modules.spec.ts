import { TenantModulesError, setTenantModules } from './tenant-modules';

/**
 * O dono do HubScale liga e desliga módulos de uma empresa pelo terminal,
 * como já cria a empresa (tenant:create).
 */

function buildPrisma(tenant: { id: string; name: string; modules: string[] } | null) {
  return {
    tenant: {
      findFirst: jest.fn().mockResolvedValue(tenant),
      update: jest
        .fn()
        .mockImplementation(({ data }: { data: { modules: string[] } }) =>
          Promise.resolve({ ...tenant, modules: data.modules }),
        ),
    },
  };
}

const LOJA = { id: 'tenant-1', name: 'Loja do João', modules: [] as string[] };

describe('setTenantModules', () => {
  it('turns the cashback module on', async () => {
    const prisma = buildPrisma(LOJA);
    const result = await setTenantModules(prisma as never, { tenant: 'tenant-1', enable: ['cashback'] });
    expect(prisma.tenant.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'tenant-1' }, data: { modules: ['cashback'] } }),
    );
    expect(result).toEqual({ tenantId: 'tenant-1', name: 'Loja do João', modules: ['cashback'] });
  });

  it('turns it off', async () => {
    const prisma = buildPrisma({ ...LOJA, modules: ['cashback'] });
    const result = await setTenantModules(prisma as never, { tenant: 'tenant-1', disable: ['cashback'] });
    expect(result.modules).toEqual([]);
  });

  it('does not duplicate a module already on', async () => {
    const prisma = buildPrisma({ ...LOJA, modules: ['cashback'] });
    const result = await setTenantModules(prisma as never, { tenant: 'tenant-1', enable: ['cashback'] });
    expect(result.modules).toEqual(['cashback']);
  });

  it('finds the company by CNPJ, with or without the mask', async () => {
    const prisma = buildPrisma(LOJA);
    await setTenantModules(prisma as never, { tenant: '11.222.333/0001-81' });
    expect(prisma.tenant.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { deletedAt: null, OR: [{ id: '11.222.333/0001-81' }, { document: '11222333000181' }] },
      }),
    );
  });

  it('only reads when nothing is turned on or off', async () => {
    const prisma = buildPrisma({ ...LOJA, modules: ['cashback'] });
    const result = await setTenantModules(prisma as never, { tenant: 'tenant-1' });
    expect(prisma.tenant.update).not.toHaveBeenCalled();
    expect(result.modules).toEqual(['cashback']);
  });

  it('refuses an unknown module', async () => {
    const prisma = buildPrisma(LOJA);
    await expect(
      setTenantModules(prisma as never, { tenant: 'tenant-1', enable: ['estoque'] }),
    ).rejects.toThrow('Módulo desconhecido: estoque. Módulos: cashback');
    expect(prisma.tenant.update).not.toHaveBeenCalled();
  });

  it('refuses a company that does not exist', async () => {
    const prisma = buildPrisma(null);
    await expect(setTenantModules(prisma as never, { tenant: 'nada' })).rejects.toThrow(
      TenantModulesError,
    );
  });
});
