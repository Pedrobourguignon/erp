import { act, renderHook } from '@testing-library/react';
import { AxiosError } from 'axios';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const add = vi.fn();
const addToast = vi.fn();
vi.mock('./use-label-queue', () => ({ useAddToLabelQueue: () => ({ mutateAsync: add, isPending: false }) }));
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ addToast }) }));

import { useQueueProducts } from './use-queue-products';

describe('useQueueProducts', () => {
  beforeEach(() => vi.clearAllMocks());

  it('queues one label of each product and says how many went', async () => {
    add.mockResolvedValueOnce({ queued: 2 });
    const { result } = renderHook(() => useQueueProducts());
    await act(() => result.current.queue(['p-1', 'p-2']));
    expect(add).toHaveBeenCalledWith([{ productId: 'p-1', quantity: 1 }, { productId: 'p-2', quantity: 1 }]);
    expect(addToast).toHaveBeenCalledWith('2 produtos foram para a fila de etiquetas.', 'success');
  });

  it('shows the reason the API gave', async () => {
    add.mockRejectedValueOnce(Object.assign(new AxiosError('400'), { response: { status: 400, data: { message: 'A fila passaria de 500 itens.' } } }));
    const { result } = renderHook(() => useQueueProducts());
    await act(() => result.current.queue(['p-1']));
    expect(addToast).toHaveBeenCalledWith('A fila passaria de 500 itens.', 'error');
  });
});
