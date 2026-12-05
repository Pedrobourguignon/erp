"use client";

import type { LabelVariables } from "@erp/validators";
import React from "react";

import { MmField } from "@/components/labels/editor/mm-field";
import type { PrintableTemplate } from "@/components/labels/label-pages";
import { LabelThumbnail } from "@/components/labels/label-thumbnail";
import { Card } from "@/components/ui/card";
import type { PlanGroup } from "@/lib/label-print-plan";
import { describeLabelPaper } from "@/lib/label-sample";
import { pluralize } from "@/lib/utils";
import { useLabelPrintStore } from "@/stores/label-print.store";

import { StartPositionPicker } from "./start-position-picker";
import { ZplDownload } from "./zpl-download";

export interface PrintGroupCardProps {
  group: PlanGroup<PrintableTemplate, LabelVariables>;
  startAt: number;
  onStartAt: (position: number) => void;
}

/** One template of the batch: how much paper it takes and how to line it up. */
export function PrintGroupCard({ group, startAt, onStartAt }: PrintGroupCardProps) {
  const { template } = group;
  const offset = useLabelPrintStore((s) => s.offsets[template.id]) ?? { x: 0, y: 0 };
  const setOffset = useLabelPrintStore((s) => s.setOffset);
  const isSheet = template.media === "SHEET";
  const first = group.pages[0]?.[0]?.data;

  return (
    <Card className="flex min-w-0 flex-col gap-3 p-4 sm:flex-row">
      <div className="flex shrink-0 items-start justify-center">
        <LabelThumbnail widthMm={template.labelWidthMm} heightMm={template.labelHeightMm} elements={template.elements} variables={first} maxWidthPx={160} maxHeightPx={110} />
      </div>
      <div className="min-w-0 flex-1 space-y-3">
        <div>
          <p className="truncate font-semibold" title={template.name}>{template.name}</p>
          <p className="text-xs text-muted-foreground">{describeLabelPaper(template)}</p>
          <p className="mt-1 text-sm">
            {pluralize(group.labels, "etiqueta")} ·{" "}
            {isSheet ? pluralize(group.sheets, "folha") : pluralize(group.sheets, "linha do rolo", "linhas do rolo")}
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-4">
          {isSheet ? <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Começar na etiqueta (folha já usada)</p>
              <StartPositionPicker columns={template.columns} rows={template.rows} value={startAt} onChange={onStartAt} />
            </div> : null}
          <div className="grid w-56 grid-cols-2 gap-2">
            <MmField id={`ajuste-x-${template.id}`} label="Ajuste → (mm)" value={offset.x} step={0.5} min={-20} max={20} onChange={(x) => setOffset(template.id, { ...offset, x })} />
            <MmField id={`ajuste-y-${template.id}`} label="Ajuste ↓ (mm)" value={offset.y} step={0.5} min={-20} max={20} onChange={(y) => setOffset(template.id, { ...offset, y })} />
            <p className="col-span-2 text-xs text-muted-foreground">Se sair torto, ajuste aqui. Fica salvo neste computador.</p>
          </div>
          {isSheet ? null : <ZplDownload group={group} offset={offset} />}
        </div>
      </div>
    </Card>
  );
}
