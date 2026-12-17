import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  cashbackKeys,
  useCashbackBalances,
  useCashbackStatement,
  useCustomerCashback,
  useUpdateCashbackSettings,
} from './use-cashback';
import { useCreateOrder, useReverseSale } from './use-orders';

const mocked = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api', () => ({ default: mocked }));

let client: QueryClient;
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});

describe('cashback queries', () => {
  it('asks the API for the page, the search and the order of the balances', async () => {
    mocked.get.mockResolvedValue({ data: { data: [], totals: { available: 0, pending: 0 } } });
    const params = { page: 2, limit: 20, search: 'ana', sortBy: 'name' as const, sortOrder: 'asc' as const };
    const { result } = renderHook(() => useCashbackBalances(params), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mocked.get).toHaveBeenCalledWith('/cashback/balances', { params });
  });

  it('only asks for a customer once there is one and the caller allows it', async () => {
    renderHook(() => useCustomerCashback(''), { wrapper });
    renderHook(() => useCustomerCashback('c1', { enabled: false }), { wrapper });
    expect(mocked.get).not.toHaveBeenCalled();

    mocked.get.mockResolvedValue({ data: { data: { available: 10 } } });
    const { result } = renderHook(() => useCustomerCashback('c1'), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual({ available: 10 }));
    expect(mocked.get).toHaveBeenCalledWith('/cashback/customers/c1');
  });

  it('pages the statement', async () => {
    mocked.get.mockResolvedValue({ data: { data: [] } });
    const { result } = renderHook(() => useCashbackStatement('c1', 3, 20), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mocked.get).toHaveBeenCalledWith('/cashback/customers/c1/statement', {
      params: { page: 3, limit: 20 },
    });
  });

  it('saves the rules and refreshes everything that depends on them', async () => {
    mocked.put.mockResolvedValue({ data: { data: {} } });
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const { result } = renderHook(() => useUpdateCashbackSettings(), { wrapper });
    const payload = {
      isActive: true, percentage: 5, releaseDays: 7, validityDays: 30,
      minPurchaseAmount: 0, minPayableAmount: 50, maxRedeemPercentage: null,
    };
    await act(() => result.current.mutateAsync(payload));
    expect(mocked.put).toHaveBeenCalledWith('/cashback/settings', payload);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: cashbackKeys.all });
  });
});

describe('sales change the balance', () => {
  // Recusada porque outra venda gastou o saldo: a tela precisa buscar o saldo novo.
  it('refreshes it even when the sale is refused', async () => {
    mocked.post.mockRejectedValue(new Error('409'));
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const { result } = renderHook(() => useCreateOrder(), { wrapper });
    await act(() => result.current.mutateAsync({ origin: 'BALCAO', items: [], shippingCost: 0 }).catch(() => undefined));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: cashbackKeys.all });
  });

  it('refreshes it after a reversal', async () => {
    mocked.post.mockResolvedValue({ data: { data: {} } });
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const { result } = renderHook(() => useReverseSale(), { wrapper });
    await act(() => result.current.mutateAsync({ id: 'o1', reason: 'defeito' }));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: cashbackKeys.all });
  });
});
