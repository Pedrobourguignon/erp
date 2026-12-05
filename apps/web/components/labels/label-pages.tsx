import type { LabelElement, LabelVariables } from "@erp/validators";
import React from "react";

import { labelPageClass, type PlanGroup, type PlanTemplate } from "@/lib/label-print-plan";

import { LabelView } from "./label-view";

export type PrintableTemplate = PlanTemplate & { name: string; elements: LabelElement[] };

export interface LabelPagesProps {
  groups: PlanGroup<PrintableTemplate, LabelVariables>[];
  /** Fine adjustment per template, for a printer that pulls the paper off-centre, in mm. */
  offsets?: Record<string, { x: number; y: number }>;
  /** On screen: a gap and a shadow between pages. On paper: nothing. */
  screen?: boolean;
}

/** Every page of the print, each one cut to its template's paper. */
export function LabelPages({ groups, offsets = {}, screen = false }: LabelPagesProps) {
  return (
    <div className={screen ? "flex flex-col items-center gap-6" : undefined}>
      {groups.map((group) =>
        group.pages.map((page, pageIndex) => (
          <div
            key={`${group.template.id}-${pageIndex}`}
            className={`${labelPageClass(group.template.id)} relative overflow-hidden bg-white ${
              screen ? "shrink-0 shadow-md ring-1 ring-black/10" : "break-after-page"
            }`}
            style={{ width: `${group.template.pageWidthMm}mm`, height: `${group.template.pageHeightMm}mm` }}
          >
            <div
              className="absolute inset-0"
              style={{ transform: `translate(${offsets[group.template.id]?.x ?? 0}mm, ${offsets[group.template.id]?.y ?? 0}mm)` }}
            >
              {page.map((label, i) => (
                <div
                  key={i}
                  className="absolute"
                  style={{ left: `${label.slot.x}mm`, top: `${label.slot.y}mm` }}
                >
                  <LabelView
                    widthMm={group.template.labelWidthMm}
                    heightMm={group.template.labelHeightMm}
                    elements={group.template.elements}
                    variables={label.data}
                  />
                </div>
              ))}
            </div>
          </div>
        )),
      )}
    </div>
  );
}
