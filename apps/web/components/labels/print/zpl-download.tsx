"use client";

import type { LabelVariables } from "@erp/validators";
import { Download } from "lucide-react";
import React, { useState } from "react";

import type { PrintableTemplate } from "@/components/labels/label-pages";
import { Button } from "@/components/ui/button";
import type { PlanGroup } from "@/lib/label-print-plan";
import { ZPL_DPIS, groupToZpl, zplFileName, type ZplDpi } from "@/lib/label-zpl";
import { cn } from "@/lib/utils";

export interface ZplDownloadProps {
  group: PlanGroup<PrintableTemplate, LabelVariables>;
  offset: { x: number; y: number };
}

/** For a thermal roll: the same labels as a ZPL file, sent straight to the printer. */
export function ZplDownload({ group, offset }: ZplDownloadProps) {
  const [dpi, setDpi] = useState<ZplDpi>(203);

  function download() {
    const blob = new Blob([groupToZpl(group, { dpi, offset })], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = zplFileName(group.template.name);
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">Térmica com ZPL (Zebra, Elgin, Argox)</p>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1" role="radiogroup" aria-label="Resolução da impressora">
          {ZPL_DPIS.map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={dpi === value}
              onClick={() => setDpi(value)}
              className={cn(
                "rounded-md border px-2 py-1 text-xs transition-colors hover:bg-muted/60 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                dpi === value && "border-primary bg-primary/5 font-medium ring-1 ring-primary",
              )}
            >
              {value} dpi
            </button>
          ))}
        </div>
        <Button type="button" variant="outline" size="sm" onClick={download}>
          <Download className="mr-2 h-4 w-4" />Baixar ZPL
        </Button>
      </div>
      <p className="max-w-xs text-xs text-muted-foreground">
        Mais nítido e rápido que pelo navegador. Envie o arquivo pelo utilitário da impressora. Usa a fonte da impressora: sem negrito nem itálico.
      </p>
    </div>
  );
}
