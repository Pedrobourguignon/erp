"use client";

import { Loader2, Printer } from "lucide-react";
import React, { useCallback, useMemo, useState } from "react";

import { Can } from "@/components/auth/can";
import type { PrintableTemplate } from "@/components/labels/label-pages";
import { LabelPrintFrame } from "@/components/labels/label-print-frame";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { useUpdateLabelTemplate } from "@/hooks/use-labels";
import { calibrate, type Calibration, type CalibrationReading, type PaperFix } from "@/lib/label-calibration";
import { getMutationErrorMessage } from "@/lib/mutation-error";
import { useLabelPrintStore } from "@/stores/label-print.store";

import { CALIBRATION_FORM_ID, CalibrationForm } from "./calibration-form";
import { CalibrationRuler } from "./calibration-ruler";

const mm = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 2 });

const FAILURES = {
  size: "A régua não bate com a largura da etiqueta do modelo. Confira a escala (100%), o papel e a resolução no driver da impressora (203 dpi na maioria das térmicas) e a largura da etiqueta no modelo. Depois imprima a régua de novo.",
  offset: "O desvio é grande demais para ser ajuste fino. Confira se o papel escolhido na janela de impressão é o deste modelo e imprima a régua de novo.",
} as const;

export interface CalibrationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  template: PrintableTemplate;
}

function PaperFixNotice({ template, fix }: { template: PrintableTemplate; fix: PaperFix }) {
  return (
    <div role="status" className="space-y-1 rounded-md border border-warning bg-warning/10 p-3 text-sm">
      <p className="font-medium">O espaço entre as colunas do rolo é {mm(fix.gapXMm)} mm, e o modelo diz {mm(template.gapXMm)} mm.</p>
      <p>
        Corrigir o modelo vale para todos os computadores; os que já foram calibrados precisam calibrar de novo.
        {fix.samePaper ? "" : ` O papel passa a ter ${mm(fix.pageWidthMm)} × ${mm(template.pageHeightMm)} mm: mude no driver e calibre de novo.`}
      </p>
    </div>
  );
}

/** Print a ruler, read the numbers at the edges, done: no arithmetic for the user. */
export function CalibrationDialog({ open, onOpenChange, template }: CalibrationDialogProps) {
  const { addToast } = useToast();
  const setOffset = useLabelPrintStore((s) => s.setOffset);
  const update = useUpdateLabelTemplate();
  const [printing, setPrinting] = useState(false);
  const [result, setResult] = useState<Calibration | null>(null);
  const templates = useMemo(() => [template], [template]);
  const clearResult = useCallback(() => setResult(null), []);
  const donePrinting = useCallback(() => setPrinting(false), []);

  function close(next: boolean) {
    if (!next) {setResult(null);}
    onOpenChange(next);
  }

  function save(x: number) {
    const { y } = useLabelPrintStore.getState().offsetOf(template.id);
    setOffset(template.id, { x, y });
    addToast("Impressora calibrada neste computador", "success");
    close(false);
  }

  function submit(reading: CalibrationReading) {
    const next = calibrate(template, reading);
    if (next.ok && !next.paperFix) {save(next.offsetX);} else {setResult(next);}
  }

  function fixTemplate({ gapXMm, marginLeftMm, pageWidthMm, offsetX }: PaperFix) {
    update.mutate({ id: template.id, gapXMm, marginLeftMm, pageWidthMm }, {
      onSuccess: () => save(offsetX),
      onError: (error) => addToast(getMutationErrorMessage(error, "Não foi possível corrigir o modelo."), "error"),
    });
  }

  const fix = result?.ok ? result.paperFix : null;

  return (
    <>
      <Dialog open={open} onOpenChange={close}>
        <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Calibrar impressora</DialogTitle>
            <DialogDescription>Uma vez por computador e modelo. Gasta uma linha do rolo.</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
            <div className="space-y-2">
              <p className="text-sm">
                <strong>1.</strong> Imprima a régua com o papel <strong>{mm(template.pageWidthMm)} × {mm(template.pageHeightMm)} mm</strong>,
                margens “Nenhuma”, escala 100% e sem cabeçalho e rodapé.
              </p>
              <Button type="button" variant="outline" disabled={printing} onClick={() => setPrinting(true)}>
                <Printer className="mr-2 h-4 w-4" />Imprimir régua
              </Button>
            </div>
            <div className="space-y-2">
              <p className="text-sm"><strong>2.</strong> Segure a etiqueta com os números em pé e diga o que a régua mostra. Cada tracinho é 1 mm.</p>
              {open ? <CalibrationForm columns={template.columns} onSubmit={submit} onEdit={clearResult} /> : null}
            </div>
            {result && !result.ok ? <p role="alert" className="text-sm text-destructive">{FAILURES[result.reason]}</p> : null}
            {fix ? <PaperFixNotice template={template} fix={fix} /> : null}
          </div>
          <DialogFooter>
            {result?.ok && fix ? (
              <>
                <Button type="button" variant="outline" onClick={() => save(result.offsetX)}>Salvar só o ajuste</Button>
                <Can permission="labels:manage" mode="disable">
                  <Button type="button" disabled={update.isPending} onClick={() => fixTemplate(fix)}>
                    {update.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}Corrigir o modelo
                  </Button>
                </Can>
              </>
            ) : (
              <>
                <Button type="button" variant="outline" onClick={() => close(false)}>Cancelar</Button>
                <Button type="submit" form={CALIBRATION_FORM_ID}>Calibrar</Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {printing ? <LabelPrintFrame templates={templates} onDone={donePrinting}><CalibrationRuler template={template} /></LabelPrintFrame> : null}
    </>
  );
}
