import { describe, it, expect } from 'vitest';

import { calibrate, type CalibrationLayout } from './label-calibration';

const tag: CalibrationLayout = { labelWidthMm: 50, columns: 2, marginLeftMm: 2.5, gapXMm: 0 };
const single: CalibrationLayout = { labelWidthMm: 40, columns: 1, marginLeftMm: 1.5, gapXMm: 0 };

describe('calibrate', () => {
  it('the offset is what the ruler shows at the edge of label 1, less the margin of the template', () => {
    expect(calibrate(tag, { left: 4, next: 54 })).toEqual({ ok: true, offsetX: 1.5, paperFix: null });
  });

  it('half a millimetre of reading error is not a wrong gap', () => {
    expect(calibrate(tag, { left: 4, next: 54.5 })).toMatchObject({ ok: true, paperFix: null });
  });

  it('a wrong gap comes with the fix, keeping the paper width the driver already has', () => {
    const result = calibrate({ ...tag, marginLeftMm: 1.5, gapXMm: 2 }, { left: 4, next: 54 });
    expect(result).toEqual({
      ok: true,
      offsetX: 2.5,
      paperFix: { gapXMm: 0, marginLeftMm: 2.5, pageWidthMm: 105, offsetX: 1.5, samePaper: true },
    });
  });

  it('a gap that does not fit the paper widens it, and says so', () => {
    const result = calibrate({ ...tag, marginLeftMm: 0.5 }, { left: 1, next: 54 });
    expect(result).toMatchObject({ ok: true, paperFix: { gapXMm: 3, marginLeftMm: 0, pageWidthMm: 103, offsetX: 1, samePaper: false } });
  });

  it('print shifted right: the zero is past the edge, so label 2 gives the offset', () => {
    expect(calibrate(tag, { left: null, next: 46.5 })).toEqual({ ok: true, offsetX: -6, paperFix: null });
  });

  it('one column: the left edge is enough', () => {
    expect(calibrate(single, { left: 3, next: null })).toEqual({ ok: true, offsetX: 1.5, paperFix: null });
  });

  it('one column shifted right: the right edge of the label gives the offset', () => {
    expect(calibrate(single, { left: null, next: 36.5 })).toEqual({ ok: true, offsetX: -5, paperFix: null });
  });

  it('labels that measure less than the template point to the scale or the wrong paper, not to an offset', () => {
    // 300 dpi numa impressora de 203: 50 mm de papel mostram só ~34 na régua.
    expect(calibrate(tag, { left: 4, next: 38 })).toEqual({ ok: false, reason: 'size' });
    expect(calibrate(tag, { left: 4, next: 70 })).toEqual({ ok: false, reason: 'size' });
  });

  it('beyond the calibration limit it is the wrong paper', () => {
    expect(calibrate(tag, { left: 30, next: 80 })).toEqual({ ok: false, reason: 'offset' });
  });
});
