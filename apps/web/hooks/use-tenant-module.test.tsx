import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { useTenantModule } from './use-tenant-module';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api', () => ({ default: { get } }));

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useTenantModule', () => {
  it('is on when the company has the module', async () => {
    get.mockResolvedValue({ data: { data: { id: 't1', modules: ['cashback'] } } });
    const { result } = renderHook(() => useTenantModule('cashback'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.enabled).toBe(true);
  });

  it('is off when it does not, and while the company is loading', async () => {
    get.mockResolvedValue({ data: { data: { id: 't1', modules: [] } } });
    const { result } = renderHook(() => useTenantModule('cashback'), { wrapper });
    expect(result.current).toMatchObject({ enabled: false, isLoading: true, isError: false });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.enabled).toBe(false);
  });

  it('says it failed instead of answering "no" when the company cannot be read', async () => {
    get.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useTenantModule('cashback'), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.enabled).toBe(false);
  });
});
