import type { LabelElement } from '@erp/validators';
import { describe, it, expect } from 'vitest';

import { shortcutAction } from './label-editor-shortcuts';

const el: LabelElement = { id: 'a', type: 'line', x: 5, y: 5, w: 10, h: 0.3 };

function key(k: string, mods: Partial<{ ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }> = {}, target = 'DIV') {
  return { key: k, ctrlKey: false, metaKey: false, shiftKey: false, ...mods, targetTag: target };
}

describe('shortcutAction', () => {
  it.each([
    ['ArrowLeft', { x: 4.5, y: 5 }],
    ['ArrowRight', { x: 5.5, y: 5 }],
    ['ArrowUp', { x: 5, y: 4.5 }],
    ['ArrowDown', { x: 5, y: 5.5 }],
  ])('%s nudges half a millimetre', (k, pos) => {
    expect(shortcutAction(key(k), el)).toEqual({ type: 'move', id: 'a', ...pos });
  });

  it('Shift + arrow moves 5 mm', () => {
    expect(shortcutAction(key('ArrowRight', { shiftKey: true }), el)).toEqual({ type: 'move', id: 'a', x: 10, y: 5 });
  });

  it('Delete removes the selected element', () => {
    expect(shortcutAction(key('Delete'), el)).toEqual({ type: 'remove', id: 'a' });
    expect(shortcutAction(key('Backspace'), el)).toEqual({ type: 'remove', id: 'a' });
  });

  it('Ctrl/⌘ + D duplicates, Ctrl/⌘ + Z undoes, with Shift redoes', () => {
    expect(shortcutAction(key('d', { ctrlKey: true }), el)).toEqual({ type: 'duplicate', id: 'a' });
    expect(shortcutAction(key('z', { metaKey: true }), null)).toEqual({ type: 'undo' });
    expect(shortcutAction(key('z', { metaKey: true, shiftKey: true }), null)).toEqual({ type: 'redo' });
    expect(shortcutAction(key('y', { ctrlKey: true }), null)).toEqual({ type: 'redo' });
  });

  it('Escape clears the selection', () => {
    expect(shortcutAction(key('Escape'), el)).toEqual({ type: 'select', id: null });
  });

  it('does nothing while the user types in a field', () => {
    expect(shortcutAction(key('Backspace', {}, 'INPUT'), el)).toBeNull();
    expect(shortcutAction(key('ArrowLeft', {}, 'TEXTAREA'), el)).toBeNull();
    expect(shortcutAction(key('z', { ctrlKey: true }, 'INPUT'), el)).toBeNull();
  });

  it('element shortcuts need a selected element', () => {
    expect(shortcutAction(key('Delete'), null)).toBeNull();
  });
});
