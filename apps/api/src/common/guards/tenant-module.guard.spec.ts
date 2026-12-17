import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';

import type { PrismaService } from '../../database/prisma/prisma.service';
import { CashbackController } from '../../modules/cashback/cashback.controller';
import { TENANT_MODULE_KEY } from '../decorators/module.decorator';

import { TenantModuleGuard } from './tenant-module.guard';

function build(required: string | undefined, modules: string[] | null) {
  const reflector = { getAllAndOverride: jest.fn(() => required) };
  const prisma = { tenant: { findUnique: jest.fn(async () => (modules ? { modules } : null)) } };
  const context = {
    getHandler: () => null,
    getClass: () => null,
    switchToHttp: () => ({ getRequest: () => ({ user: { tenantId: 't1' } }) }),
  };
  const guard = new TenantModuleGuard(reflector as unknown as Reflector, prisma as unknown as PrismaService);
  return { run: () => guard.canActivate(context as unknown as ExecutionContext), prisma };
}

describe('TenantModuleGuard', () => {
  it('rota sem módulo passa sem consultar o banco', async () => {
    const { run, prisma } = build(undefined, null);
    await expect(run()).resolves.toBe(true);
    expect(prisma.tenant.findUnique).not.toHaveBeenCalled();
  });

  it('passa com o módulo contratado', async () => {
    await expect(build('cashback', ['fiscal', 'cashback']).run()).resolves.toBe(true);
  });

  it.each([[['fiscal']], [[]], [null]])('recusa com 403 quando a empresa tem %j', async (modules) => {
    const attempt = build('cashback', modules).run();
    await expect(attempt).rejects.toThrow(ForbiddenException);
    await expect(attempt).rejects.toThrow('não está ativo para esta empresa');
  });

  it('o controller de cashback inteiro exige o módulo', () => {
    expect(Reflect.getMetadata(TENANT_MODULE_KEY, CashbackController)).toBe('cashback');
  });
});
