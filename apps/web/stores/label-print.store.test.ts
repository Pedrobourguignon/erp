import { describe, it, expect, beforeEach } from 'vitest';

import { MAX_OFFSET_MM, useLabelPrintStore } from './label-print.store';

describe('useLabelPrintStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useLabelPrintStore.setState({ offsets: {} });
  });

  it('remembers the printer offset of each template on this computer', () => {
    useLabelPrintStore.getState().setOffset('lt-1', { x: 1.5, y: -0.5 });
    expect(useLabelPrintStore.getState().offsetOf('lt-1')).toEqual({ x: 1.5, y: -0.5 });
    expect(useLabelPrintStore.getState().offsetOf('lt-2')).toEqual({ x: 0, y: 0 });
    expect(localStorage.getItem('erp-label-print')).toContain('"lt-1"');
  });

  it('caps an offset typed by mistake', () => {
    useLabelPrintStore.getState().setOffset('lt-1', { x: 80, y: -80 });
    expect(useLabelPrintStore.getState().offsetOf('lt-1')).toEqual({ x: MAX_OFFSET_MM, y: -MAX_OFFSET_MM });
  });
});
