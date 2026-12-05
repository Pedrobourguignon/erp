import type { LabelElement, LabelVariables } from "@erp/validators";
import React from "react";

import { fitScale, PX_PER_MM, SAMPLE_LABEL_VARIABLES } from "@/lib/label-sample";

import { LabelView } from "./label-view";

export interface LabelThumbnailProps {
  widthMm: number;
  heightMm: number;
  elements: LabelElement[];
  variables?: LabelVariables;
  /** Box the label is fitted into, in CSS pixels. */
  maxWidthPx: number;
  maxHeightPx: number;
}

/** A label scaled to fit a box — model cards and the print preview. */
export function LabelThumbnail({
  widthMm,
  heightMm,
  elements,
  variables = SAMPLE_LABEL_VARIABLES,
  maxWidthPx,
  maxHeightPx,
}: LabelThumbnailProps) {
  const scale = fitScale(widthMm, heightMm, maxWidthPx, maxHeightPx);
  return (
    <div
      className="relative shrink-0 overflow-hidden rounded-sm shadow-sm ring-1 ring-black/15"
      style={{ width: widthMm * PX_PER_MM * scale, height: heightMm * PX_PER_MM * scale }}
    >
      <div className="origin-top-left" style={{ transform: `scale(${scale})` }}>
        <LabelView widthMm={widthMm} heightMm={heightMm} elements={elements} variables={variables} />
      </div>
    </div>
  );
}
