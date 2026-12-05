import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

import api from '@/lib/api';

import {
  labelKeys,
  useCreateLabelTemplate,
  useDeleteLabelTemplate,
  useDuplicateLabelTemplate,
  useLabelItems,
  useLabelTemplate,
  useLabelTemplates,
  useProductsForLabels,
  useUpdateLabelTemplate,
} from './use-labels';

const mockedApi = vi.mocked(api);

function setup() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
  return { wrapper, invalidate };
}

describe('labelKeys', () => {
  it('follows the [entity, action, params] convention', () => {
    expect(labelKeys.templates()).toEqual(['labels', 'templates']);
    expect(labelKeys.template('lt-1')).toEqual(['labels', 'templates', 'lt-1']);
    expect(labelKeys.items({ productIds: ['p-1'] })).toEqual(['labels', 'items', { productIds: ['p-1'] }]);
  });
});

describe('queries', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists the templates', async () => {
    mockedApi.get.mockResolvedValueOnce({ data: { success: true, data: [{ id: 'lt-1' }] } });
    const { wrapper } = setup();
    const { result } = renderHook(() => useLabelTemplates(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockedApi.get).toHaveBeenCalledWith('/labels/templates');
    expect(result.current.data).toEqual([{ id: 'lt-1' }]);
  });

  it('exposes the error instead of an empty list', async () => {
    mockedApi.get.mockRejectedValueOnce(new Error('403'));
    const { wrapper } = setup();
    const { result } = renderHook(() => useLabelTemplates(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
  });

  it('reads one template by id', async () => {
    mockedApi.get.mockResolvedValueOnce({ data: { data: { id: 'lt-1' } } });
    const { wrapper } = setup();
    const { result } = renderHook(() => useLabelTemplate('lt-1'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockedApi.get).toHaveBeenCalledWith('/labels/templates/lt-1');
  });

  it('loads the printable lines for the picked products', async () => {
    mockedApi.post.mockResolvedValueOnce({ data: { data: { companyName: 'Loja', todayKey: '2026-12-05', items: [] } } });
    const { wrapper } = setup();
    const params = { productIds: ['p-1', 'p-2'], warehouseId: 'wh-1' };
    const { result } = renderHook(() => useLabelItems(params), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockedApi.post).toHaveBeenCalledWith('/labels/items', params);
  });

  it('does not ask for lines while nothing was picked', () => {
    const { wrapper } = setup();
    renderHook(() => useLabelItems(null), { wrapper });
    expect(mockedApi.post).not.toHaveBeenCalled();
  });
});

describe('mutations', () => {
  beforeEach(() => vi.clearAllMocks());

  it('creates, updates, duplicates and deletes, refreshing the templates and the lines', async () => {
    mockedApi.post.mockResolvedValue({ data: { data: { id: 'lt-1' } } });
    mockedApi.patch.mockResolvedValue({ data: { data: { id: 'lt-1' } } });
    mockedApi.delete.mockResolvedValue({ data: { data: { id: 'lt-1' } } });
    const { wrapper, invalidate } = setup();

    const create = renderHook(() => useCreateLabelTemplate(), { wrapper }).result;
    const update = renderHook(() => useUpdateLabelTemplate(), { wrapper }).result;
    const duplicate = renderHook(() => useDuplicateLabelTemplate(), { wrapper }).result;
    const remove = renderHook(() => useDeleteLabelTemplate(), { wrapper }).result;

    await create.current.mutateAsync({ name: 'A' } as never);
    await update.current.mutateAsync({ id: 'lt-1', isDefault: true });
    await duplicate.current.mutateAsync('lt-1');
    await remove.current.mutateAsync('lt-1');

    expect(mockedApi.post).toHaveBeenCalledWith('/labels/templates', { name: 'A' });
    expect(mockedApi.patch).toHaveBeenCalledWith('/labels/templates/lt-1', { isDefault: true });
    expect(mockedApi.post).toHaveBeenCalledWith('/labels/templates/lt-1/duplicate');
    expect(mockedApi.delete).toHaveBeenCalledWith('/labels/templates/lt-1');
    // O vínculo categoria → modelo muda qual modelo cada linha usa.
    expect(invalidate).toHaveBeenCalledWith({ queryKey: labelKeys.all });
  });
});

describe('useProductsForLabels', () => {
  beforeEach(() => vi.clearAllMocks());

  it('turns a filter into the ids of its products, once each', async () => {
    mockedApi.post.mockResolvedValueOnce({
      data: { data: { items: [{ productId: 'p1' }, { productId: 'p1' }, { productId: 'p2' }] } },
    });
    const { wrapper } = setup();
    const { result } = renderHook(() => useProductsForLabels(), { wrapper });
    const ids = await result.current.mutateAsync({ categoryId: 'cat-1' });
    expect(mockedApi.post).toHaveBeenCalledWith('/labels/items', { categoryId: 'cat-1' });
    expect(ids).toEqual(['p1', 'p2']);
  });
});
