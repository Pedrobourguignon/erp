import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

import api from '@/lib/api';

import { labelQueueKey, useAddToLabelQueue, useLabelQueue, useLabelSuggestions, useRemoveFromLabelQueue } from './use-label-queue';

const mockedApi = vi.mocked(api);

function setup() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
  return { wrapper, invalidate };
}

describe('label queue hooks', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reads the queue under the labels key', async () => {
    mockedApi.get.mockResolvedValueOnce({ data: { success: true, data: [{ key: 'p-1', quantity: 2 }] } });
    const { wrapper } = setup();
    const { result } = renderHook(() => useLabelQueue(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockedApi.get).toHaveBeenCalledWith('/labels/queue');
    expect(labelQueueKey).toEqual(['labels', 'queue']);
    expect(result.current.data).toEqual([{ key: 'p-1', quantity: 2 }]);
  });

  it('adds to the queue and refreshes it', async () => {
    mockedApi.post.mockResolvedValueOnce({ data: { success: true, data: { queued: 1 } } });
    const { wrapper, invalidate } = setup();
    const { result } = renderHook(() => useAddToLabelQueue(), { wrapper });
    await act(() => result.current.mutateAsync([{ productId: 'p-1', quantity: 1 }]));
    expect(mockedApi.post).toHaveBeenCalledWith('/labels/queue', { items: [{ productId: 'p-1', quantity: 1 }] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: labelQueueKey });
  });

  it('removes the printed lines, or empties the queue with no keys', async () => {
    mockedApi.post.mockResolvedValue({ data: { success: true, data: { removed: 1 } } });
    const { wrapper, invalidate } = setup();
    const { result } = renderHook(() => useRemoveFromLabelQueue(), { wrapper });
    await act(() => result.current.mutateAsync(['p-1']));
    await act(() => result.current.mutateAsync(undefined));
    expect(mockedApi.post).toHaveBeenNthCalledWith(1, '/labels/queue/remove', { keys: ['p-1'] });
    expect(mockedApi.post).toHaveBeenNthCalledWith(2, '/labels/queue/remove', {});
    expect(invalidate).toHaveBeenCalledWith({ queryKey: labelQueueKey });
  });

  it('asks for the lines of a source', async () => {
    mockedApi.post.mockResolvedValueOnce({ data: { success: true, data: { lines: [{ key: 'p-1', quantity: 3 }] } } });
    const { wrapper } = setup();
    const { result } = renderHook(() => useLabelSuggestions(), { wrapper });
    let lines: unknown;
    await act(async () => {
      lines = await result.current.mutateAsync({ source: 'entries', from: '2026-12-01', warehouseId: 'w-1' });
    });
    expect(mockedApi.post).toHaveBeenCalledWith('/labels/suggestions', { source: 'entries', from: '2026-12-01', warehouseId: 'w-1' });
    expect(lines).toEqual([{ key: 'p-1', quantity: 3 }]);
  });
});
