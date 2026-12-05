import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api', () => ({ default: { post: vi.fn() } }));

import api from '@/lib/api';

import { useFillBarcodes, useNextBarcode } from './use-internal-barcodes';

const post = vi.mocked(api.post);

function setup() {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
  return { wrapper, invalidate };
}

describe('internal barcode hooks', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reserves the next code for the form', async () => {
    post.mockResolvedValueOnce({ data: { success: true, data: { code: '2000000000015' } } });
    const { wrapper } = setup();
    const { result } = renderHook(() => useNextBarcode(), { wrapper });
    let code = '';
    await act(async () => {
      code = await result.current.mutateAsync();
    });
    expect(post).toHaveBeenCalledWith('/products/barcodes/next');
    expect(code).toBe('2000000000015');
  });

  it('fills the picked products and refreshes products and labels', async () => {
    post.mockResolvedValueOnce({ data: { success: true, data: { generated: 2, alreadyHad: 1 } } });
    const { wrapper, invalidate } = setup();
    const { result } = renderHook(() => useFillBarcodes(), { wrapper });
    await act(() => result.current.mutateAsync(['p-1', 'p-2', 'p-3']));
    expect(post).toHaveBeenCalledWith('/products/barcodes/fill', { productIds: ['p-1', 'p-2', 'p-3'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['products'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['labels'] });
  });
});
