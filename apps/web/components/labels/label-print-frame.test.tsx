import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const printWindow = vi.fn();
vi.mock('@/lib/print-window', () => ({ printWindow: (w: Window) => printWindow(w) }));
vi.mock('@/lib/print-styles', () => ({ copyStyles: () => Promise.resolve() }));

import { LabelPrintFrame } from './label-print-frame';

const templates = [{
  id: 't', media: 'ROLL' as const, labelWidthMm: 40, labelHeightMm: 25, columns: 1, rows: 1, pageWidthMm: 43, pageHeightMm: 25,
  marginTopMm: 0, marginLeftMm: 1.5, gapXMm: 0, gapYMm: 0,
}];

describe('LabelPrintFrame', () => {
  afterEach(() => {
    document.body.className = '';
  });

  it('prints in the font of the app: the classes that set it live on <body>', async () => {
    document.body.className = 'fonte_do_app';
    const onDone = vi.fn();
    render(<LabelPrintFrame templates={templates} onDone={onDone}><p>etiqueta</p></LabelPrintFrame>);
    const frame = screen.getByTitle('Etiquetas para impressão') as HTMLIFrameElement;

    let loaded: () => void = () => undefined;
    Object.defineProperty(frame.contentDocument!, 'fonts', { value: { ready: new Promise<void>((r) => { loaded = r; }) } });
    await waitFor(() => expect(frame.contentDocument!.body).toHaveClass('fonte_do_app'));
    await new Promise((r) => setTimeout(r, 50));
    // A fonte ainda não carregou: imprimir agora sairia na fonte reserva.
    expect(printWindow).not.toHaveBeenCalled();

    loaded();
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(printWindow).toHaveBeenCalledTimes(1);
  });
});
