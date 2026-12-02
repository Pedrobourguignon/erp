import { AuditService } from './audit.service';

function build() {
  const prisma = {
    auditLog: {
      create: jest.fn().mockResolvedValue({}),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
  };
  const service = new AuditService(prisma as never);
  return { service, prisma };
}

describe('AuditService.record', () => {
  it('guarda a descrição legível dentro do metadata, junto com o resto', async () => {
    const { service, prisma } = build();
    await service.record({
      tenantId: 't1',
      userId: 'u1',
      entity: 'Order',
      entityId: 'o1',
      action: 'CREATE',
      description: 'Criou a venda VD-1',
      metadata: { total: 90 },
    });
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenantId: 't1',
        userId: 'u1',
        metadata: { total: 90, description: 'Criou a venda VD-1' },
      }),
    });
  });

  it('sem descrição, deixa o metadata como veio', async () => {
    const { service, prisma } = build();
    await service.record({
      tenantId: 't1',
      entity: 'Order',
      entityId: 'o1',
      action: 'UPDATE',
      metadata: { reason: 'x' },
    });
    expect(prisma.auditLog.create.mock.calls[0][0].data.metadata).toEqual({ reason: 'x' });
  });

  it('nunca derruba a operação se a gravação falhar', async () => {
    const { service, prisma } = build();
    prisma.auditLog.create.mockRejectedValue(new Error('db fora'));
    await expect(
      service.record({ tenantId: 't1', entity: 'Order', entityId: 'o1', action: 'CREATE' }),
    ).resolves.toBeUndefined();
  });
});

describe('AuditService.record — origem', () => {
  it('guarda IP e navegador de quem fez', async () => {
    const { service, prisma } = build();
    await service.record({
      tenantId: 't1',
      userId: 'u1',
      entity: 'User',
      entityId: 'u1',
      action: 'LOGIN',
      ip: '10.0.0.9',
      userAgent: 'Mozilla/5.0',
    });
    expect(prisma.auditLog.create.mock.calls[0][0].data).toMatchObject({
      ip: '10.0.0.9',
      userAgent: 'Mozilla/5.0',
    });
  });
});

describe('AuditService.findAll', () => {
  it('sempre filtra pela empresa e traz o nome de quem fez', async () => {
    const { service, prisma } = build();
    await service.findAll('t1', { page: 1, limit: 20 });
    const args = prisma.auditLog.findMany.mock.calls[0][0];
    expect(args.where).toEqual({ tenantId: 't1' });
    expect(args.include.user.select).toEqual({ id: true, name: true });
    expect(args.orderBy).toEqual({ createdAt: 'desc' });
  });

  it('aplica filtros de usuário, entidade, ação e período (dia inteiro no fuso)', async () => {
    const { service, prisma } = build();
    await service.findAll('t1', {
      page: 2,
      limit: 10,
      userId: 'u9',
      entity: 'Order',
      entityId: 'o1',
      action: 'DELETE',
      from: '2026-12-01',
      to: '2026-12-01',
    });
    const args = prisma.auditLog.findMany.mock.calls[0][0];
    expect(args.where).toMatchObject({
      tenantId: 't1',
      userId: 'u9',
      entity: 'Order',
      entityId: 'o1',
      action: 'DELETE',
    });
    expect(args.where.createdAt.gte.toISOString()).toBe('2026-12-01T03:00:00.000Z');
    expect(args.where.createdAt.lte.toISOString()).toBe('2026-12-02T02:59:59.999Z');
    expect(args.skip).toBe(10);
    expect(args.take).toBe(10);
  });

  it('devolve linhas legíveis: descrição, usuário e paginação', async () => {
    const { service, prisma } = build();
    prisma.auditLog.findMany.mockResolvedValue([
      {
        id: 'a1',
        createdAt: new Date('2026-12-01T15:00:00.000Z'),
        action: 'CREATE',
        entity: 'Order',
        entityId: 'o1',
        user: { id: 'u1', name: 'Maria' },
        ip: '10.0.0.1',
        metadata: { description: 'Criou a venda VD-1', total: 90 },
        oldData: null,
        newData: null,
      },
    ]);
    prisma.auditLog.count.mockResolvedValue(1);
    const result = await service.findAll('t1', { page: 1, limit: 20 });
    expect(result.data[0]).toMatchObject({
      id: 'a1',
      description: 'Criou a venda VD-1',
      user: { id: 'u1', name: 'Maria' },
      entity: 'Order',
    });
    expect(result.meta).toMatchObject({ total: 1, page: 1, limit: 20, totalPages: 1 });
  });

  it('log sem usuário (sistema) volta com user null e descrição vazia', async () => {
    const { service, prisma } = build();
    prisma.auditLog.findMany.mockResolvedValue([
      { id: 'a2', createdAt: new Date(), action: 'UPDATE', entity: 'X', entityId: '1', user: null, ip: null, metadata: null, oldData: null, newData: null },
    ]);
    prisma.auditLog.count.mockResolvedValue(1);
    const { data } = await service.findAll('t1', { page: 1, limit: 20 });
    expect(data[0].user).toBeNull();
    expect(data[0].description).toBeNull();
  });
});

describe('AuditService.findForEntity', () => {
  it('traz só o que a tela do registro precisa, da empresa certa, em ordem cronológica', async () => {
    const { service, prisma } = build();
    prisma.auditLog.findMany.mockResolvedValue([
      {
        id: 'a1',
        createdAt: new Date('2026-12-01T15:00:00.000Z'),
        action: 'CREATE',
        user: { id: 'u1', name: 'Maria' },
        metadata: { description: 'Criou a venda', ip: 'x' },
        ip: '10.0.0.1',
        oldData: { segredo: 1 },
        newData: { segredo: 2 },
      },
    ]);
    const rows = await service.findForEntity('t1', 'Order', 'o1');
    expect(prisma.auditLog.findMany.mock.calls[0][0].where).toEqual({
      tenantId: 't1',
      entity: 'Order',
      entityId: 'o1',
    });
    expect(prisma.auditLog.findMany.mock.calls[0][0].orderBy).toEqual({ createdAt: 'asc' });
    expect(rows).toEqual([
      {
        id: 'a1',
        createdAt: new Date('2026-12-01T15:00:00.000Z'),
        action: 'CREATE',
        description: 'Criou a venda',
        user: { id: 'u1', name: 'Maria' },
      },
    ]);
  });
});
