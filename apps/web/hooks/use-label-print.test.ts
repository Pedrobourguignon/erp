import type { LabelItemResponse } from '@erp/shared-types';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const useLabelItems = vi.fn();
vi.mock('./use-labels', () => ({
  useLabelItems: (params: unknown) => useLabelItems(params),
  useLabelTemplates: () => ({
    data: [
      {
        id: 'joia', name: 'Joia', media: 'ROLL', pageWidthMm: 106, pageHeightMm: 22, labelWidthMm: 33, labelHeightMm: 22,
        columns: 3, rows: 1, marginTopMm: 0, marginLeftMm: 1.5, gapXMm: 2, gapYMm: 0, elements: [], isDefault: true,
        categories: [], brands: [], updatedAt: '',
      },
    ],
    isLoading: false,
  }),
}));

import { useLabelPrint } from './use-label-print';

function item(key: string, stock: number, productId = key): LabelItemResponse {
  return {
    key, productId, variantId: null, name: key, variantName: null, sku: key, ean: null, salePrice: 10, promoPrice: null,
    categoryName: null, brandName: null, stock, templateId: 'joia', templateSource: 'default',
  };
}

function variant(productId: string, variantId: string): LabelItemResponse {
  return { ...item(`${productId}:${variantId}`, 0, productId), variantId };
}

const response = { companyName: 'Loja', todayKey: '2026-12-05', items: [item('a', 5), item('b', 0), variant('c', 'm'), variant('c', 'g')] };

describe('useLabelPrint', () => {
  beforeEach(() => {
    useLabelItems.mockReset();
    useLabelItems.mockImplementation((params: { productIds: string[] } | null) => ({
      data: params ? { ...response, items: response.items.filter((i) => params.productIds.includes(i.productId)) } : undefined,
      isLoading: false,
      error: null,
    }));
  });

  it('asks for nothing until a product is picked', () => {
    renderHook(() => useLabelPrint([]));
    expect(useLabelItems).toHaveBeenLastCalledWith(null);
  });

  it('starts every new line with one label', async () => {
    const { result } = renderHook(() => useLabelPrint(['a', 'b']));
    await waitFor(() => expect(result.current.quantities).toEqual({ a: 1, b: 1 }));
    expect(result.current.plan.totalLabels).toBe(2);
  });

  it('adds products once, and asks for the stock of the chosen warehouse', () => {
    const { result } = renderHook(() => useLabelPrint(['a']));
    act(() => result.current.addProducts(['a', 'b']));
    act(() => result.current.setWarehouseId('wh-1'));
    expect(useLabelItems).toHaveBeenLastCalledWith({ productIds: ['a', 'b'], warehouseId: 'wh-1' });
  });

  it('one label per unit in stock, for every line', async () => {
    const { result } = renderHook(() => useLabelPrint(['a', 'b']));
    await waitFor(() => expect(result.current.items).toHaveLength(2));
    act(() => result.current.applyStockQuantities());
    expect(result.current.quantities).toEqual({ a: 5, b: 0 });
    expect(result.current.plan.totalLabels).toBe(5);
  });

  it('the same quantity for every line', async () => {
    const { result } = renderHook(() => useLabelPrint(['a', 'b']));
    await waitFor(() => expect(result.current.items).toHaveLength(2));
    act(() => result.current.applySameQuantity(3));
    expect(result.current.plan.totalLabels).toBe(6);
  });

  it('removing a line takes it out of the print', async () => {
    const { result } = renderHook(() => useLabelPrint(['a', 'b']));
    await waitFor(() => expect(result.current.items).toHaveLength(2));
    act(() => result.current.removeItem(result.current.items[0]));
    expect(result.current.items.map((i) => i.key)).toEqual(['b']);
    expect(useLabelItems).toHaveBeenLastCalledWith({ productIds: ['b'] });
  });

  describe('addLines (entrada, preço alterado, fila)', () => {
    it('brings the quantity of each line, and only the variant that entered', async () => {
      const { result } = renderHook(() => useLabelPrint([]));
      act(() => result.current.addLines([
        { key: 'a', productId: 'a', variantId: null, quantity: 7 },
        { key: 'c:m', productId: 'c', variantId: 'm', quantity: 4 },
      ]));
      await waitFor(() => expect(result.current.items.map((i) => i.key)).toEqual(['a', 'c:m']));
      await waitFor(() => expect(result.current.quantities).toMatchObject({ a: 7, 'c:m': 4 }));
    });

    it('a line for the product applies to each of its variants; no quantity means one', async () => {
      const { result } = renderHook(() => useLabelPrint([]));
      act(() => result.current.addLines([
        { key: 'c', productId: 'c', variantId: null, quantity: 2 },
        { key: 'b', productId: 'b', variantId: null, quantity: null },
      ]));
      await waitFor(() => expect(result.current.quantities).toEqual({ b: 1, 'c:m': 2, 'c:g': 2 }));
    });

    it('replaces the quantity of a line already in the batch', async () => {
      const { result } = renderHook(() => useLabelPrint(['a']));
      await waitFor(() => expect(result.current.quantities).toEqual({ a: 1 }));
      act(() => result.current.addLines([{ key: 'a', productId: 'a', variantId: null, quantity: 9 }]));
      await waitFor(() => expect(result.current.quantities).toEqual({ a: 9 }));
    });

    it('picking the product by hand brings its other variants back', async () => {
      const { result } = renderHook(() => useLabelPrint([]));
      act(() => result.current.addLines([{ key: 'c:m', productId: 'c', variantId: 'm', quantity: 1 }]));
      await waitFor(() => expect(result.current.items).toHaveLength(1));
      act(() => result.current.addProducts(['c']));
      await waitFor(() => expect(result.current.items.map((i) => i.key)).toEqual(['c:m', 'c:g']));
    });

    it('remembers which queue lines are in the batch, until they are removed or cleared', async () => {
      const { result } = renderHook(() => useLabelPrint([]));
      act(() => result.current.addLines(
        [{ key: 'a', productId: 'a', variantId: null, quantity: 1 }, { key: 'c', productId: 'c', variantId: null, quantity: 1 }],
        { fromQueue: true },
      ));
      await waitFor(() => expect(result.current.items).toHaveLength(3));
      expect(result.current.queueKeys).toEqual(['a', 'c']);
      act(() => result.current.removeItem(result.current.items[0]));
      await waitFor(() => expect(result.current.queueKeys).toEqual(['c']));
      act(() => result.current.clear());
      expect(result.current.queueKeys).toEqual([]);
    });
  });
});
