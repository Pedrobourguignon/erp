"use client";

import { Eye, Printer } from "lucide-react";
import React, { useCallback, useMemo, useState } from "react";

import { LabelPages } from "@/components/labels/label-pages";
import { LabelPrintFrame } from "@/components/labels/label-print-frame";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { useLabelPrint } from "@/hooks/use-label-print";
import { MAX_LABELS_PER_PRINT } from "@/lib/label-print-plan";
import { pluralize } from "@/lib/utils";
import { useLabelPrintStore } from "@/stores/label-print.store";

export interface PrintActionsProps {
  plan: ReturnType<typeof useLabelPrint>["plan"];
  /** The print dialog closed: the labels went to the printer (or the user cancelled there). */
  onPrinted?: () => void;
}

/** Why the print button is off, or null when it can print. */
export function printBlocker(plan: PrintActionsProps["plan"]): string | null {
  if (plan.tooMany) {return `São ${plan.totalLabels} etiquetas; imprima no máximo ${MAX_LABELS_PER_PRINT} por vez.`;}
  if (plan.withoutTemplate.length > 0) {
    return `${pluralize(plan.withoutTemplate.length, "linha está", "linhas estão")} sem modelo. Escolha o modelo na tabela ou um modelo para o lote.`;
  }
  if (plan.totalLabels === 0) {return "Informe quantas etiquetas imprimir.";}
  return null;
}

export function PrintActions({ plan, onPrinted }: PrintActionsProps) {
  const [printing, setPrinting] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const offsets = useLabelPrintStore((s) => s.offsets);
  const blocker = printBlocker(plan);
  const done = useCallback(() => {
    setPrinting(false);
    onPrinted?.();
  }, [onPrinted]);
  const templates = useMemo(() => plan.groups.map((g) => g.template), [plan.groups]);

  return (
    <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-end">
      {blocker ? <p className="text-sm text-destructive sm:mr-auto">{blocker}</p> : null}
      <Button type="button" variant="outline" disabled={blocker !== null} onClick={() => setPreviewing(true)}>
        <Eye className="mr-2 h-4 w-4" />Pré-visualizar
      </Button>
      <Button type="button" disabled={blocker !== null || printing} onClick={() => setPrinting(true)}>
        <Printer className="mr-2 h-4 w-4" />Imprimir {plan.totalLabels > 0 ? pluralize(plan.totalLabels, "etiqueta") : ""}
      </Button>

      <Dialog open={previewing} onOpenChange={setPreviewing}>
        <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-5xl">
          <DialogHeader>
            <DialogTitle>Pré-visualização</DialogTitle>
            <DialogDescription>
              Assim as etiquetas vão para o papel. Na janela de impressão, deixe margens em “Nenhuma”, escala em 100% e
              desligue cabeçalho e rodapé.
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-auto bg-muted/50 p-4">
            <LabelPages groups={plan.groups} offsets={offsets} screen />
          </div>
        </DialogContent>
      </Dialog>

      {printing ? <LabelPrintFrame templates={templates} onDone={done}>
          <LabelPages groups={plan.groups} offsets={offsets} />
        </LabelPrintFrame> : null}
    </div>
  );
}
