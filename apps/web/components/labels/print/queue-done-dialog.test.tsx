import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const remove = vi.fn();
const addToast = vi.fn();
vi.mock('@/hooks/use-label-queue', () => ({ useRemoveFromLabelQueue: () => ({ mutateAsync: remove, isPending: false }) }));
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ addToast }) }));

import { QueueDoneDialog } from './queue-done-dialog';

describe('QueueDoneDialog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('takes the printed lines out of the queue', async () => {
    remove.mockResolvedValueOnce({ removed: 2 });
    const onOpenChange = vi.fn();
    render(<QueueDoneDialog open keys={['p-1', 'p-2:v']} onOpenChange={onOpenChange} />);

    expect(screen.getByText(/2 itens da fila/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tirar da fila' }));

    await waitFor(() => expect(remove).toHaveBeenCalledWith(['p-1', 'p-2:v']));
    expect(addToast).toHaveBeenCalledWith('2 itens saíram da fila.', 'success');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows what the API said when it fails, and keeps the dialog open', async () => {
    remove.mockRejectedValueOnce({ response: { status: 400, data: { message: 'Falhou X' } } });
    const onOpenChange = vi.fn();
    render(<QueueDoneDialog open keys={['p-1']} onOpenChange={onOpenChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Tirar da fila' }));

    await waitFor(() => expect(addToast).toHaveBeenCalledWith(expect.any(String), 'error'));
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});
