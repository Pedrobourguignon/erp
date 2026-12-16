import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mutate = vi.fn();
const addToast = vi.fn();
let allowed = true;
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ addToast }) }));
vi.mock('@/hooks/use-labels', () => ({ useUpdateLabelTemplate: () => ({ mutate, isPending: false }) }));
vi.mock('@/hooks/use-permissions', () => ({
  usePermissions: () => ({ can: () => allowed, canAny: () => allowed, canAll: () => allowed, isLoaded: true }),
}));

import type { PrintableTemplate } from '@/components/labels/label-pages';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useLabelPrintStore } from '@/stores/label-print.store';

import { CalibrationDialog } from './calibration-dialog';
import { CalibrationRuler } from './calibration-ruler';

const tag: PrintableTemplate = {
  id: 'tag', name: 'Tag', media: 'ROLL', labelWidthMm: 50, labelHeightMm: 75, columns: 2, rows: 1, pageWidthMm: 105, pageHeightMm: 75,
  marginTopMm: 0, marginLeftMm: 2.5, gapXMm: 0, gapYMm: 0, elements: [],
};
const offset = () => useLabelPrintStore.getState().offsetOf('tag');
const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const submit = () => userEvent.click(screen.getByRole('button', { name: 'Calibrar' }));

function open(template = tag) {
  const onOpenChange = vi.fn();
  render(<TooltipProvider><CalibrationDialog open onOpenChange={onOpenChange} template={template} /></TooltipProvider>);
  return onOpenChange;
}

describe('CalibrationDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    allowed = true;
    useLabelPrintStore.setState({ offsets: { tag: { x: 9, y: 2 } } });
  });

  it('saves the offset from the two numbers, replacing the old one and keeping the vertical', async () => {
    const onOpenChange = open();
    type(/etiqueta 1/, '4');
    type(/etiqueta 2/, '54');
    await submit();
    await waitFor(() => expect(offset()).toEqual({ x: 1.5, y: 2 }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(mutate).not.toHaveBeenCalled();
  });

  it('accepts a comma', async () => {
    open();
    type(/etiqueta 1/, '3,5');
    type(/etiqueta 2/, '53,5');
    await submit();
    await waitFor(() => expect(offset().x).toBe(1));
  });

  it('asks for the missing number instead of doing nothing', async () => {
    open();
    await submit();
    expect(await screen.findAllByText('Informe o número que você lê na régua')).toHaveLength(2);
    expect(offset().x).toBe(9);
  });

  it('without a number at the first edge, label 2 is enough', async () => {
    open();
    await userEvent.click(screen.getByRole('checkbox'));
    type(/etiqueta 2/, '46,5');
    await submit();
    await waitFor(() => expect(offset().x).toBe(-6));
  });

  it('a wrong gap is fixed on the template, then the offset is saved', async () => {
    mutate.mockImplementation((_payload, { onSuccess }) => onSuccess());
    open({ ...tag, marginLeftMm: 1.5, gapXMm: 2 });
    type(/etiqueta 1/, '4');
    type(/etiqueta 2/, '54');
    await submit();
    await userEvent.click(await screen.findByRole('button', { name: 'Corrigir o modelo' }));
    expect(mutate.mock.calls[0][0]).toEqual({ id: 'tag', gapXMm: 0, marginLeftMm: 2.5, pageWidthMm: 105 });
    expect(offset().x).toBe(1.5);
  });

  it('who cannot edit templates still saves the offset', async () => {
    allowed = false;
    open({ ...tag, marginLeftMm: 1.5, gapXMm: 2 });
    type(/etiqueta 1/, '4');
    type(/etiqueta 2/, '54');
    await submit();
    expect(await screen.findByTestId('permission-disabled')).toHaveTextContent('Corrigir o modelo');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar só o ajuste' }));
    expect(offset().x).toBe(2.5);
  });

  it('a wrong scale is explained, not saved; typing again clears the message', async () => {
    open();
    type(/etiqueta 1/, '4');
    type(/etiqueta 2/, '38');
    await submit();
    expect(await screen.findByRole('alert')).toHaveTextContent(/escala \(100%\)/);
    expect(offset().x).toBe(9);
    type(/etiqueta 2/, '54');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('CalibrationRuler', () => {
  it('counts from the paper edge, one tick per millimetre', () => {
    const { container } = render(<CalibrationRuler template={tag} />);
    expect(container.querySelectorAll('[data-mm]')).toHaveLength(106);
    expect((container.querySelector('[data-mm="54"]') as HTMLElement).style.left).toBe('54mm');
    expect(screen.getByText('Etiqueta 2')).toBeInTheDocument();
  });
});
