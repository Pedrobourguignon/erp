import type { LabelElement } from '@erp/validators';
import { describe, it, expect } from 'vitest';

import { editorReducer, initialEditorState, type EditorDraft } from './label-editor-state';

/**
 * O editor arrasta e redimensiona em mm. Nenhuma ação deixa um elemento fora
 * da etiqueta — o schema da API recusaria o modelo na hora de salvar.
 */

function draft(elements: LabelElement[] = []): EditorDraft {
  return {
    name: 'Teste', media: 'ROLL', pageWidthMm: 43, pageHeightMm: 25, labelWidthMm: 40, labelHeightMm: 25,
    columns: 1, rows: 1, marginTopMm: 0, marginLeftMm: 1.5, gapXMm: 0, gapYMm: 0, elements, installments: 3, minInstallmentCents: 0,
  };
}

const text: LabelElement = {
  id: 't1', type: 'text', x: 2, y: 2, w: 20, h: 5, content: '{{nome}}', fontSize: 8, bold: false, align: 'left',
};

describe('editorReducer', () => {
  it('adds an element inside the label and selects it', () => {
    const state = editorReducer(initialEditorState(draft()), { type: 'add', elementType: 'barcode' });
    const added = state.draft.elements[0];
    expect(added.type).toBe('barcode');
    expect(added.x + added.w).toBeLessThanOrEqual(40);
    expect(added.y + added.h).toBeLessThanOrEqual(25);
    expect(state.selectedId).toBe(added.id);
  });

  it('a new element lands in the first free space, not on top of the others', () => {
    let state = initialEditorState(draft());
    state = editorReducer(state, { type: 'add', elementType: 'text' });
    state = editorReducer(state, { type: 'add', elementType: 'text' });
    const [first, second] = state.draft.elements;
    expect(second.y).toBeGreaterThanOrEqual(first.y + first.h);
  });

  it('with no free space left, it goes to the top and stays selected to be moved', () => {
    let state = initialEditorState(draft());
    state = editorReducer(state, { type: 'add', elementType: 'text', patch: { y: 0, h: 25 } as never });
    state = editorReducer(state, { type: 'add', elementType: 'text' });
    expect(state.draft.elements[1].y).toBe(1);
    expect(state.selectedId).toBe(state.draft.elements[1].id);
  });

  it('adds a ready-made element, like the big bold price', () => {
    const state = editorReducer(initialEditorState(draft()), {
      type: 'add', elementType: 'text', patch: { content: '{{preco}}', fontSize: 16, bold: true, h: 99 },
    });
    expect(state.draft.elements[0]).toMatchObject({ content: '{{preco}}', fontSize: 16, bold: true });
    expect(state.draft.elements[0].h).toBeLessThanOrEqual(25);
  });

  it('keeps a dragged element inside the label', () => {
    const state = editorReducer(initialEditorState(draft([text])), { type: 'move', id: 't1', x: 35, y: -4 });
    expect(state.draft.elements[0]).toMatchObject({ x: 20, y: 0 });
  });

  it('rounds positions to tenths of a millimetre', () => {
    const state = editorReducer(initialEditorState(draft([text])), { type: 'move', id: 't1', x: 3.14159, y: 1.06 });
    expect(state.draft.elements[0]).toMatchObject({ x: 3.1, y: 1.1 });
  });

  it('centers an element on the label, one axis at a time, as one undo step', () => {
    let state = editorReducer(initialEditorState(draft([text])), { type: 'center', id: 't1', axis: 'horizontal' });
    expect(state.draft.elements[0]).toMatchObject({ x: 10, y: 2, w: 20, h: 5 });
    state = editorReducer(state, { type: 'center', id: 't1', axis: 'vertical' });
    expect(state.draft.elements[0]).toMatchObject({ x: 10, y: 10, w: 20, h: 5 });
    state = editorReducer(state, { type: 'undo' });
    expect(state.draft.elements[0]).toMatchObject({ x: 10, y: 2 });
  });

  it('resizes within the label and never below 1 mm', () => {
    let state = editorReducer(initialEditorState(draft([text])), { type: 'resize', id: 't1', w: 99, h: 0.2 });
    expect(state.draft.elements[0]).toMatchObject({ w: 38, h: 1 });
    state = editorReducer(state, { type: 'resize', id: 't1', w: 10, h: 10 });
    expect(state.draft.elements[0]).toMatchObject({ w: 10, h: 10 });
  });

  it('updates the properties of an element', () => {
    const state = editorReducer(initialEditorState(draft([text])), { type: 'update', id: 't1', patch: { bold: true, content: '{{preco}}' } });
    expect(state.draft.elements[0]).toMatchObject({ bold: true, content: '{{preco}}' });
  });

  it('duplicates next to the original and selects the copy', () => {
    const state = editorReducer(initialEditorState(draft([text])), { type: 'duplicate', id: 't1' });
    expect(state.draft.elements).toHaveLength(2);
    expect(state.draft.elements[1]).toMatchObject({ x: 3, y: 3, content: '{{nome}}' });
    expect(state.selectedId).toBe(state.draft.elements[1].id);
    expect(state.draft.elements[1].id).not.toBe('t1');
  });

  it('removes and clears the selection', () => {
    let state = editorReducer(initialEditorState(draft([text])), { type: 'select', id: 't1' });
    state = editorReducer(state, { type: 'remove', id: 't1' });
    expect(state.draft.elements).toEqual([]);
    expect(state.selectedId).toBeNull();
  });

  it('undoes and redoes', () => {
    let state = editorReducer(initialEditorState(draft([text])), { type: 'update', id: 't1', patch: { bold: true } });
    state = editorReducer(state, { type: 'undo' });
    expect(state.draft.elements[0]).toMatchObject({ bold: false });
    state = editorReducer(state, { type: 'redo' });
    expect(state.draft.elements[0]).toMatchObject({ bold: true });
  });

  it('a drag is one undo step, however many moves it had', () => {
    let state = initialEditorState(draft([text]));
    state = editorReducer(state, { type: 'checkpoint' });
    state = editorReducer(state, { type: 'move', id: 't1', x: 5, y: 5, record: false });
    state = editorReducer(state, { type: 'move', id: 't1', x: 8, y: 8, record: false });
    state = editorReducer(state, { type: 'undo' });
    expect(state.draft.elements[0]).toMatchObject({ x: 2, y: 2 });
  });

  it('a smaller label pulls the elements back inside', () => {
    const state = editorReducer(initialEditorState(draft([{ ...text, x: 15, w: 20 }])), {
      type: 'layout',
      patch: { labelWidthMm: 30, labelHeightMm: 20 },
    });
    const el = state.draft.elements[0];
    expect(el.x + el.w).toBeLessThanOrEqual(30);
    expect(state.draft.labelWidthMm).toBe(30);
  });

  it('marks the draft as changed until it is saved', () => {
    let state = initialEditorState(draft([text]));
    expect(state.dirty).toBe(false);
    state = editorReducer(state, { type: 'update', id: 't1', patch: { bold: true } });
    expect(state.dirty).toBe(true);
    state = editorReducer(state, { type: 'saved' });
    expect(state.dirty).toBe(false);
  });
});
