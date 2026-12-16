import type { LabelElement } from '@erp/validators';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';

import { ElementProperties } from './element-properties';

const text: LabelElement = { id: 'a', type: 'text', x: 2, y: 2, w: 20, h: 5, content: 'Por {{preco}}', fontSize: 8, bold: false, align: 'left' };

describe('ElementProperties', () => {
  it('edits the text of the element', () => {
    const dispatch = vi.fn();
    render(<ElementProperties element={text} dispatch={dispatch} />);
    fireEvent.change(screen.getByLabelText('Conteúdo'), { target: { value: '{{nome}}' } });
    expect(dispatch).toHaveBeenCalledWith({ type: 'update', id: 'a', patch: { content: '{{nome}}' } });
  });

  it('toggles bold and alignment', async () => {
    const dispatch = vi.fn();
    render(<ElementProperties element={text} dispatch={dispatch} />);
    await userEvent.click(screen.getByRole('button', { name: 'Negrito' }));
    await userEvent.click(screen.getByRole('button', { name: 'Centralizar texto' }));
    expect(dispatch).toHaveBeenCalledWith({ type: 'update', id: 'a', patch: { bold: true } });
    expect(dispatch).toHaveBeenCalledWith({ type: 'update', id: 'a', patch: { align: 'center' } });
  });

  it('centers any element on the label, on each axis', async () => {
    const dispatch = vi.fn();
    render(<ElementProperties element={{ id: 'q', type: 'qrcode', x: 1, y: 1, w: 10, h: 10, content: '{{sku}}' }} dispatch={dispatch} />);
    await userEvent.click(screen.getByRole('button', { name: 'Centralizar na horizontal' }));
    await userEvent.click(screen.getByRole('button', { name: 'Centralizar na vertical' }));
    expect(dispatch).toHaveBeenNthCalledWith(1, { type: 'center', id: 'q', axis: 'horizontal' });
    expect(dispatch).toHaveBeenNthCalledWith(2, { type: 'center', id: 'q', axis: 'vertical' });
  });

  it('moves the element by typing millimetres, accepting a comma', () => {
    const dispatch = vi.fn();
    render(<ElementProperties element={text} dispatch={dispatch} />);
    fireEvent.change(screen.getByLabelText('Esquerda'), { target: { value: '3.5' } });
    expect(dispatch).toHaveBeenCalledWith({ type: 'update', id: 'a', patch: { x: 3.5 } });
  });

  it('warns about a variable that does not exist, before saving', () => {
    render(<ElementProperties element={{ ...text, content: '{{precoo}}' }} dispatch={vi.fn()} />);
    expect(screen.getByText(/\{\{precoo\}\} não existe/)).toBeInTheDocument();
  });

  it('removes and duplicates', async () => {
    const dispatch = vi.fn();
    render(<ElementProperties element={text} dispatch={dispatch} />);
    await userEvent.click(screen.getByRole('button', { name: 'Duplicar elemento' }));
    await userEvent.click(screen.getByRole('button', { name: 'Remover elemento' }));
    expect(dispatch).toHaveBeenCalledWith({ type: 'duplicate', id: 'a' });
    expect(dispatch).toHaveBeenCalledWith({ type: 'remove', id: 'a' });
  });
});
