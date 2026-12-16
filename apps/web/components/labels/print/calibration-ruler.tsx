import type { LabelLayout } from "@erp/validators";
import React from "react";

import { labelPageClass, type PlanTemplate } from "@/lib/label-print-plan";

/** Millimetres from the paper's edge where label `column` starts in the template. */
function labelLeft(t: LabelLayout, column: number): number {
  return t.marginLeftMm + column * (t.labelWidthMm + t.gapXMm);
}

const tickHeight = (mm: number) => (mm % 10 === 0 ? 5 : mm % 5 === 0 ? 3.5 : 2);

/**
 * One row of the roll with a ruler counted from the paper's edge. Printed
 * without the offset of this computer: the reading is absolute, so calibrating
 * twice gives the same answer. Ticks are borders, not backgrounds — the browser
 * drops backgrounds on paper.
 */
export function CalibrationRuler({ template }: { template: PlanTemplate }) {
  const top = Math.min(20, template.labelHeightMm * 0.2);
  const marks = Array.from({ length: Math.floor(template.pageWidthMm) + 1 }, (_, mm) => mm);

  return (
    <div
      className={`${labelPageClass(template.id)} relative overflow-hidden bg-white text-black`}
      style={{ width: `${template.pageWidthMm}mm`, height: `${template.pageHeightMm}mm` }}
    >
      {marks.map((mm) => (
        <React.Fragment key={mm}>
          <div
            data-mm={mm}
            className="absolute border-l border-black"
            style={{ left: `${mm}mm`, top: `${top}mm`, height: `${tickHeight(mm)}mm`, borderLeftWidth: "0.25mm" }}
          />
          {mm % 5 === 0 ? (
            <span className="absolute font-bold leading-none" style={{ left: `${mm + 0.4}mm`, top: `${top + 5.2}mm`, fontSize: "7pt" }}>{mm}</span>
          ) : null}
        </React.Fragment>
      ))}
      {Array.from({ length: template.columns }, (_, i) => (
        <span
          key={i}
          className="absolute text-center font-bold leading-none"
          style={{ left: `${labelLeft(template, i)}mm`, width: `${template.labelWidthMm}mm`, top: `${top + 9}mm`, fontSize: "8pt" }}
        >
          Etiqueta {i + 1}
        </span>
      ))}
    </div>
  );
}
