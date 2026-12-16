import { rollPageWidth, type LabelLayout } from "@erp/validators";

import { MAX_OFFSET_MM } from "@/stores/label-print.store";

export type CalibrationLayout = Pick<LabelLayout, "labelWidthMm" | "columns" | "marginLeftMm" | "gapXMm">;

/**
 * What the user read on the printed ruler, in mm.
 * - `left`: at the left edge of label 1; `null` when the zero fell past the
 *   edge (print shifted right) and there is no number there.
 * - `next`: at the left edge of label 2 or, on a one-column roll, at the right
 *   edge of the only label.
 */
export interface CalibrationReading {
  left: number | null;
  next: number | null;
}

export interface PaperFix {
  gapXMm: number;
  marginLeftMm: number;
  pageWidthMm: number;
  /** The offset of this computer once the template is fixed. */
  offsetX: number;
  /** False when the paper got wider: the driver needs the new size. */
  samePaper: boolean;
}

export type Calibration =
  | { ok: true; offsetX: number; paperFix: PaperFix | null }
  /** `size`: scale, resolution or label width. `offset`: too far, wrong paper. */
  | { ok: false; reason: "size" | "offset" };

/** The ruler is read by eye: below this it is reading error, not a wrong gap. */
const GAP_TOLERANCE_MM = 1;
const MIN_GAP_MM = -2;
const MAX_GAP_MM = 12;

const round2 = (v: number) => Math.round(v * 100) / 100;

/** Keeps the paper width, so the size already set in the driver stays right. */
function fixPaper(layout: CalibrationLayout, gapXMm: number, left: number): PaperFix {
  const width = rollPageWidth(layout);
  const used = layout.columns * layout.labelWidthMm + (layout.columns - 1) * gapXMm;
  const marginLeftMm = Math.max(0, round2((width - used) / 2));
  const pageWidthMm = rollPageWidth({ ...layout, gapXMm, marginLeftMm });
  return { gapXMm, marginLeftMm, pageWidthMm, offsetX: round2(left - marginLeftMm), samePaper: pageWidthMm === width };
}

/** Turns the two numbers read on the ruler into the offset of this computer. */
export function calibrate(layout: CalibrationLayout, { left, next }: CalibrationReading): Calibration {
  const gap = layout.columns > 1 ? layout.gapXMm : 0;
  const edge = left ?? (next ?? 0) - layout.labelWidthMm - gap;
  let paperFix: PaperFix | null = null;

  if (left !== null && next !== null && layout.columns > 1) {
    const measured = next - left - layout.labelWidthMm;
    if (measured < MIN_GAP_MM || measured > MAX_GAP_MM) {return { ok: false, reason: "size" };}
    const realGap = Math.max(0, round2(measured));
    if (Math.abs(realGap - gap) >= GAP_TOLERANCE_MM) {paperFix = fixPaper(layout, realGap, left);}
  }

  const offsetX = round2(edge - layout.marginLeftMm);
  if (Math.abs(offsetX) > MAX_OFFSET_MM) {return { ok: false, reason: "offset" };}
  return { ok: true, offsetX, paperFix };
}
