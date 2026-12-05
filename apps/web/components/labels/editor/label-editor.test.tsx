import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';

import type { LabelTemplate } from '@/hooks/use-labels';

const mutateAsync = vi.fn();
const addToast = vi.fn();

vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ addToast }) }));
vi.mock('@/hooks/use-labels', () => ({
  useUpdateLabelTemplate: () => ({ mutateAsync, isPending: false }),
  useLabelTemplates: () => ({ data: [] }),
  useLabelItems: () => ({ data: undefined, isError: false }),
}));
vi.mock('@/hooks/use-products', () => ({
  useCategories: () => ({ data: { data: [{ id: 'cat-1', name: 'Roupas' }] } }),
  useBrands: () => ({ data: { data: [] } }),
}));

import { LabelEditor } from './label-editor';

const template: LabelTemplate = {
  id: 'lt-1', name: 'Gôndola', media: 'ROLL', pageWidthMm: 43, pageHeightMm: 25, labelWidthMm: 40, labelHeightMm: 25,
  columns: 1, rows: 1, marginTopMm: 0, marginLeftMm: 1.5, gapXMm: 0, gapYMm: 0, installments: 3, minInstallmentCents: 0, isDefault: true,
  elements: [{ id: 'n', type: 'text', x: 1, y: 1, w: 30, h: 5, content: '{{nome}}', fontSize: 8, bold: false, align: 'left', maxLines: 1 }],
  categories: [], brands: [], updatedAt: '2026-12-05T12:00:00.000Z',
};

describe('LabelEditor', () => {
  beforeEach(() => vi.clearAllMocks());

  it('saves the design and where it applies', async () => {
    mutateAsync.mockResolvedValue({});
    render(<LabelEditor template={template} />);
    await userEvent.click(screen.getByRole('button', { name: 'Preço' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Roupas' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(mutateAsync).toHaveBeenCalledTimes(1);
    const payload = mutateAsync.mock.calls[0][0];
    expect(payload).toMatchObject({ id: 'lt-1', name: 'Gôndola', categoryIds: ['cat-1'], brandIds: [] });
    expect(payload.elements.map((e: { content?: string }) => e.content)).toEqual(['{{nome}}', '{{preco}}']);
    expect(addToast).toHaveBeenCalledWith('Modelo salvo.', 'success');
  });

  it('adds the installment price, and the installments set here reach the label and the save', async () => {
    mutateAsync.mockResolvedValue({});
    render(<LabelEditor template={template} />);
    await userEvent.click(screen.getByRole('button', { name: 'Parcelado' }));
    expect(screen.getByText(/ou 3x de R\$\s23,30/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Parcelar em até'), { target: { value: '6' } });
    expect(screen.getByText(/ou 6x de R\$\s11,65/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(mutateAsync.mock.calls[0][0]).toMatchObject({ installments: 6, minInstallmentCents: 0 });
  });

  it('refuses to save an unknown variable and says which', async () => {
    render(<LabelEditor template={template} />);
    await userEvent.click(screen.getByRole('button', { name: 'Texto: {{nome}}' }));
    fireEvent.change(screen.getByLabelText('Conteúdo'), { target: { value: '{{custo}}' } });
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(mutateAsync).not.toHaveBeenCalled();
    expect(addToast).toHaveBeenCalledWith('Variável desconhecida: {{custo}}', 'error');
  });

  it('Delete removes the selected element; Ctrl+Z brings it back', async () => {
    render(<LabelEditor template={template} />);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Texto: {{nome}}' }));
    fireEvent.keyDown(window, { key: 'Delete' });
    expect(screen.queryByRole('button', { name: 'Texto: {{nome}}' })).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(screen.getByRole('button', { name: 'Texto: {{nome}}' })).toBeInTheDocument();
  });

  it('does not offer to save before something changes', () => {
    render(<LabelEditor template={template} />);
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
  });
});
