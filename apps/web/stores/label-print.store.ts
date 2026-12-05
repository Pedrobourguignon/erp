import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface PrintOffset {
  x: number;
  y: number;
}

/** Beyond this it is not calibration, it is the wrong paper. */
export const MAX_OFFSET_MM = 20;

const ZERO: PrintOffset = { x: 0, y: 0 };
const clamp = (v: number) => Math.min(MAX_OFFSET_MM, Math.max(-MAX_OFFSET_MM, Number.isFinite(v) ? v : 0));

interface LabelPrintState {
  /** Per template: each printer pulls the paper a little off, and that is per machine, not per company. */
  offsets: Record<string, PrintOffset>;
  offsetOf: (templateId: string) => PrintOffset;
  setOffset: (templateId: string, offset: PrintOffset) => void;
}

/**
 * Printer calibration kept in this browser. It belongs to the computer the
 * printer is plugged into — saving it on the template would shift the labels
 * of every other store of the company.
 */
export const useLabelPrintStore = create<LabelPrintState>()(
  persist(
    (set, get) => ({
      offsets: {},
      offsetOf: (templateId) => get().offsets[templateId] ?? ZERO,
      setOffset: (templateId, offset) =>
        set((state) => ({ offsets: { ...state.offsets, [templateId]: { x: clamp(offset.x), y: clamp(offset.y) } } })),
    }),
    { name: "erp-label-print", partialize: (state) => ({ offsets: state.offsets }) },
  ),
);
