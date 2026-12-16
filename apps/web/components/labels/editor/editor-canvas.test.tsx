import type { LabelElement } from '@erp/validators';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

import type { EditorDraft } from '@/lib/label-editor-state';
import { PX_PER_MM, SAMPLE_LABEL_VARIABLES } from '@/lib/label-sample';

import { EditorCanvas } from './editor-canvas';

// jsdom não tem PointerEvent: sem isto o fireEvent perde clientX/clientY.
if (!('PointerEvent' in window)) {
  class PointerEventPolyfill extends MouseEvent {
    pointerId: number;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 0;
    }
  }
  Object.assign(window, { PointerEvent: PointerEventPolyfill });
}

const el: LabelElement = { id: 'a', type: 'text', x: 2, y: 2, w: 20, h: 5, content: '{{nome}}', fontSize: 8, bold: false, align: 'left', maxLines: 1 };
const draft: EditorDraft = {
  name: 'T', media: 'ROLL', pageWidthMm: 43, pageHeightMm: 25, labelWidthMm: 40, labelHeightMm: 25,
  columns: 1, rows: 1, marginTopMm: 0, marginLeftMm: 1.5, gapXMm: 0, gapYMm: 0, elements: [el], installments: 3, minInstallmentCents: 0,
};

function setup(selectedId: string | null = null) {
  const dispatch = vi.fn();
  render(<EditorCanvas draft={draft} selectedId={selectedId} variables={SAMPLE_LABEL_VARIABLES} zoom={2} dispatch={dispatch} />);
  return dispatch;
}

describe('EditorCanvas', () => {
  it('shows the label with the sample product', () => {
    setup();
    expect(screen.getByText('Camiseta Básica')).toBeInTheDocument();
  });

  it('dragging moves the element by the millimetres under the pointer, snapped to 0,5 mm, as one undo step', () => {
    const dispatch = setup();
    const handle = screen.getByRole('button', { name: 'Texto: {{nome}}' });
    fireEvent.pointerDown(handle, { clientX: 0, clientY: 0, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: PX_PER_MM * 2 * 3.1, clientY: PX_PER_MM * 2 * 1, pointerId: 1 });
    fireEvent.pointerUp(handle, { pointerId: 1 });
    expect(dispatch).toHaveBeenCalledWith({ type: 'select', id: 'a' });
    expect(dispatch).toHaveBeenCalledWith({ type: 'checkpoint' });
    expect(dispatch).toHaveBeenCalledWith({ type: 'move', id: 'a', x: 5, y: 3, record: false });
  });

  it('the corner handle of the selected element resizes it', () => {
    const dispatch = setup('a');
    const corner = screen.getByRole('button', { name: 'Texto: {{nome}}' }).querySelector('span') as HTMLElement;
    fireEvent.pointerDown(corner, { clientX: 0, clientY: 0, pointerId: 1 });
    fireEvent.pointerMove(corner, { clientX: PX_PER_MM * 2 * 4, clientY: 0, pointerId: 1 });
    expect(dispatch).toHaveBeenCalledWith({ type: 'resize', id: 'a', w: 24, h: 5, record: false });
  });

  it('the selection and the resize handle do not use theme colours: the paper is white in the dark theme too', () => {
    setup('a');
    const element = screen.getByRole('button', { name: 'Texto: {{nome}}' });
    const corner = element.querySelector('span') as HTMLElement;
    expect(element).toHaveClass('ring-blue-600');
    expect(corner).toHaveClass('bg-blue-600');
    expect(`${element.className} ${corner.className}`).not.toMatch(/primary/);
  });

  it('clicking the empty label clears the selection', () => {
    const dispatch = setup('a');
    fireEvent.pointerDown(screen.getByTestId('label-canvas'));
    expect(dispatch).toHaveBeenCalledWith({ type: 'select', id: null });
  });
});
