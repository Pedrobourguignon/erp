import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const next = vi.fn();
const addToast = vi.fn();
vi.mock('@/hooks/use-internal-barcodes', () => ({ useNextBarcode: () => ({ mutateAsync: next, isPending: false }) }));
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ addToast }) }));
vi.mock('@/components/auth/can', () => ({ Can: ({ children }: { children: React.ReactNode }) => <>{children}</> }));

import { TooltipProvider } from '@/components/ui/tooltip';

import { GenerateBarcodeButton, InternalBarcodeHint } from './generate-barcode-button';

describe('GenerateBarcodeButton', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fills the field with the next in-store code', async () => {
    next.mockResolvedValueOnce('2000000000015');
    const onCode = vi.fn();
    render(<TooltipProvider><GenerateBarcodeButton onCode={onCode} /></TooltipProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Gerar código de barras' }));
    await waitFor(() => expect(onCode).toHaveBeenCalledWith('2000000000015'));
  });

  it('says why when it fails', async () => {
    next.mockRejectedValueOnce(new Error('x'));
    render(<TooltipProvider><GenerateBarcodeButton onCode={vi.fn()} /></TooltipProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Gerar código de barras' }));
    await waitFor(() => expect(addToast).toHaveBeenCalledWith('Erro ao gerar o código de barras.', 'error'));
  });
});

describe('GenerateBarcodeButton with a code already in the field', () => {
  beforeEach(() => vi.clearAllMocks());

  it('does not replace it: the field has to be cleared first', () => {
    render(<TooltipProvider><GenerateBarcodeButton current="7891234567895" onCode={vi.fn()} /></TooltipProvider>);
    const button = screen.getByRole('button', { name: 'Gerar código de barras' });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(next).not.toHaveBeenCalled();
  });

  it('works again once the field is empty (spaces count as empty)', () => {
    render(<TooltipProvider><GenerateBarcodeButton current="  " onCode={vi.fn()} /></TooltipProvider>);
    expect(screen.getByRole('button', { name: 'Gerar código de barras' })).toBeEnabled();
  });
});

describe('InternalBarcodeHint', () => {
  it('explains an in-store code, and stays quiet for a factory one', () => {
    const { rerender } = render(<InternalBarcodeHint value="2000000000015" />);
    expect(screen.getByText(/Código interno da loja/)).toBeInTheDocument();
    rerender(<InternalBarcodeHint value="7891234567895" />);
    expect(screen.queryByText(/Código interno da loja/)).not.toBeInTheDocument();
  });
});
