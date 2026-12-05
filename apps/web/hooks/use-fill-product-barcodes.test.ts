import { act, renderHook } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mutateAsync = vi.fn();
const addToast = vi.fn();
vi.mock('./use-internal-barcodes', () => ({ useFillBarcodes: () => ({ mutateAsync, isPending: false }) }));
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ addToast }) }));

import { useFillProductBarcodes } from './use-fill-product-barcodes';

describe('useFillProductBarcodes', () => {
  beforeEach(() => vi.clearAllMocks());

  it('says how many codes were made and how many products already had one', async () => {
    mutateAsync.mockResolvedValueOnce({ generated: 3, alreadyHad: 1 });
    const { result } = renderHook(() => useFillProductBarcodes());
    await act(() => result.current.fill(['a', 'b']));
    expect(mutateAsync).toHaveBeenCalledWith(['a', 'b']);
    expect(addToast).toHaveBeenCalledWith('3 códigos de barras gerados. 1 já tinha código e ficou como estava.', 'success');
  });

  it('says nothing was needed when every one had a code', async () => {
    mutateAsync.mockResolvedValueOnce({ generated: 0, alreadyHad: 2 });
    const { result } = renderHook(() => useFillProductBarcodes());
    await act(() => result.current.fill(['a', 'b']));
    expect(addToast).toHaveBeenCalledWith('Todos os produtos escolhidos já têm código de barras.', 'info');
  });

  it('shows the reason on failure', async () => {
    mutateAsync.mockRejectedValueOnce(new Error('x'));
    const { result } = renderHook(() => useFillProductBarcodes());
    await act(() => result.current.fill(['a']));
    expect(addToast).toHaveBeenCalledWith('Erro ao gerar os códigos de barras.', 'error');
  });
});
