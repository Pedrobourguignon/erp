import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const suggest = vi.fn();
const addToast = vi.fn();
let queue: { data?: { key: string; productId: string; variantId: string | null; quantity: number }[]; error: unknown; isLoading: boolean };

vi.mock('@/hooks/use-label-queue', () => ({
  useLabelSuggestions: () => ({ mutateAsync: suggest, isPending: false }),
  useLabelQueue: () => queue,
}));
vi.mock('@/hooks/use-inventory', () => ({ useWarehouses: () => ({ data: { data: [{ id: 'loja', name: 'Loja' }] }, isLoading: false, error: null }) }));
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ addToast }) }));
vi.mock('@/lib/utils', async (orig) => ({ ...(await orig<Record<string, unknown>>()), todayDateKey: () => '2026-12-05' }));

import { PrintSources } from './print-sources';

describe('PrintSources', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queue = { data: [], error: null, isLoading: false };
  });

  it('brings what entered the stock since the day, in the chosen warehouse', async () => {
    const lines = [{ key: 'p-1', productId: 'p-1', variantId: null, quantity: 6 }];
    suggest.mockResolvedValueOnce(lines);
    const onLines = vi.fn();
    render(<PrintSources warehouseId="loja" onWarehouse={vi.fn()} onLines={onLines} />);

    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-12-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Trazer' }));

    await waitFor(() => expect(onLines).toHaveBeenCalledWith(lines));
    expect(suggest).toHaveBeenCalledWith({ source: 'entries', from: '2026-12-01', warehouseId: 'loja' });
    expect(addToast).toHaveBeenCalledWith('1 produto adicionado.', 'success');
  });

  it('price changes ignore the warehouse, and say so when nothing changed', async () => {
    suggest.mockResolvedValueOnce([]);
    const onLines = vi.fn();
    render(<PrintSources warehouseId="loja" onWarehouse={vi.fn()} onLines={onLines} />);

    fireEvent.click(screen.getByRole('radio', { name: 'Preço alterado' }));
    fireEvent.click(screen.getByRole('button', { name: 'Trazer' }));

    await waitFor(() => expect(addToast).toHaveBeenCalledWith('Nenhum preço mudou desde 05/12/2026.', 'info'));
    expect(suggest).toHaveBeenCalledWith({ source: 'price-changes', from: '2026-12-05' });
    expect(onLines).not.toHaveBeenCalled();
  });

  it('refuses a day in the future before asking', () => {
    render(<PrintSources warehouseId="" onWarehouse={vi.fn()} onLines={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-12-09' } });
    expect(screen.getByText('A data não pode ser depois de hoje.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trazer' })).toBeDisabled();
  });

  it('shows the queue and brings it with its quantities', () => {
    queue.data = [
      { key: 'p-1', productId: 'p-1', variantId: null, quantity: 2 },
      { key: 'p-2:v', productId: 'p-2', variantId: 'v', quantity: 1 },
    ];
    const onLines = vi.fn();
    render(<PrintSources warehouseId="" onWarehouse={vi.fn()} onLines={onLines} />);

    fireEvent.click(screen.getByRole('button', { name: 'Imprimir a fila (2 itens)' }));

    expect(onLines).toHaveBeenCalledWith(
      [
        { key: 'p-1', productId: 'p-1', variantId: null, quantity: 2 },
        { key: 'p-2:v', productId: 'p-2', variantId: 'v', quantity: 1 },
      ],
      { fromQueue: true },
    );
  });

  it('a queue that failed to load says so instead of looking empty', () => {
    queue = { data: undefined, error: new Error('boom'), isLoading: false };
    render(<PrintSources warehouseId="" onWarehouse={vi.fn()} onLines={vi.fn()} />);
    expect(screen.getByText(/Não foi possível carregar a fila/)).toBeInTheDocument();
  });
});
