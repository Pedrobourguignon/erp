import { claimOrder } from './claim-order';

const order = { id: 'o1', updatedAt: new Date('2026-12-16T12:00:00.000Z') };

describe('claimOrder', () => {
  it('only takes the order exactly as it was read, inside the company', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });

    await claimOrder({ order: { updateMany } } as never, 't1', order);

    expect(updateMany.mock.calls[0][0].where).toEqual({
      id: 'o1', tenantId: 't1', updatedAt: order.updatedAt,
    });
  });

  it('refuses when someone changed it in between', async () => {
    const tx = { order: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) } };

    await expect(claimOrder(tx as never, 't1', order)).rejects.toThrow(/acabou de ser alterado/);
  });
});
