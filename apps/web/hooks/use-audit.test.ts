import type { AuditLogEntry, OrderActivityEntry } from '@erp/shared-types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api', () => ({ default: { get: vi.fn() } }));

import api from '@/lib/api';

import { auditKeys, useAuditLog, useOrderActivity } from './use-audit';

const mockedApi = vi.mocked(api);

function wrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return React.createElement(QueryClientProvider, { client }, children);
  };
}

describe('auditKeys', () => {
  it('namespaces the queries', () => {
    expect(auditKeys.all).toEqual(['audit']);
    expect(auditKeys.order('o1')).toEqual(['audit', 'order', 'o1']);
  });
});

describe('useAuditLog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('envia só os filtros aplicados', async () => {
    const page = { data: [] as AuditLogEntry[], meta: { total: 0, page: 1, limit: 20 } };
    mockedApi.get.mockResolvedValueOnce({ data: page });

    const { result } = renderHook(
      () => useAuditLog({ page: 1, limit: 20, userId: 'u1', action: undefined, from: '2026-12-01', to: undefined }),
      { wrapper: wrapper() }
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockedApi.get).toHaveBeenCalledWith('/audit', {
      params: { page: 1, limit: 20, userId: 'u1', from: '2026-12-01' },
    });
    expect(result.current.data).toEqual(page);
  });

  it('expõe o erro (ex.: 403) em vez de fingir lista vazia', async () => {
    mockedApi.get.mockRejectedValueOnce(Object.assign(new Error('x'), { response: { status: 403 } }));
    const { result } = renderHook(() => useAuditLog({ page: 1, limit: 20 }), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});

describe('useOrderActivity', () => {
  beforeEach(() => vi.clearAllMocks());

  it('busca o histórico do pedido', async () => {
    const rows: OrderActivityEntry[] = [
      { id: 'a1', createdAt: '2026-12-01T15:00:00.000Z', action: 'CREATE', description: 'Criou', user: null },
    ];
    mockedApi.get.mockResolvedValueOnce({ data: { data: rows } });

    const { result } = renderHook(() => useOrderActivity('o1'), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockedApi.get).toHaveBeenCalledWith('/orders/o1/activity');
    expect(result.current.data).toEqual(rows);
  });

  it('não consulta sem id', () => {
    renderHook(() => useOrderActivity(''), { wrapper: wrapper() });
    expect(mockedApi.get).not.toHaveBeenCalled();
  });
});
