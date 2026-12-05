"use client";

import { LABEL_PRESETS, labelLayoutSchema, labelTemplateSchema, rollPageWidth, type LabelLayout } from "@erp/validators";
import { zodResolver } from "@hookform/resolvers/zod";
import React, { useEffect } from "react";
import { useForm, type Path } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useInvalidSubmit } from "@/hooks/use-invalid-submit";

/** For a roll the page is derived: one row of labels, the width of the roll. */
export function normalizeLayout(v: LabelLayout): LabelLayout {
  if (v.media === "SHEET") {return v;}
  return { ...v, rows: 1, marginTopMm: 0, gapYMm: 0, pageHeightMm: v.labelHeightMm, pageWidthMm: rollPageWidth(v) };
}

// Same rule as the API: the grid must fit the paper.
const schema = labelLayoutSchema.superRefine((v, ctx) => {
  const result = labelTemplateSchema.safeParse({ ...normalizeLayout(v), name: "-", elements: [] });
  if (!result.success) {
    result.error.issues.forEach((issue) => ctx.addIssue({ ...issue, path: issue.path }));
  }
});

export interface PaperDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  layout: LabelLayout;
  onSubmit: (layout: LabelLayout) => void;
}

type Field = { name: Path<LabelLayout>; label: string; sheetOnly?: boolean; integer?: boolean };

const FIELDS: Field[] = [
  { name: "labelWidthMm", label: "Largura da etiqueta (mm)" },
  { name: "labelHeightMm", label: "Altura da etiqueta (mm)" },
  { name: "columns", label: "Colunas", integer: true },
  { name: "rows", label: "Linhas por folha", integer: true, sheetOnly: true },
  { name: "pageWidthMm", label: "Largura da folha (mm)", sheetOnly: true },
  { name: "pageHeightMm", label: "Altura da folha (mm)", sheetOnly: true },
  { name: "marginTopMm", label: "Margem superior (mm)", sheetOnly: true },
  { name: "marginLeftMm", label: "Margem esquerda (mm)" },
  { name: "gapXMm", label: "Espaço entre colunas (mm)" },
  { name: "gapYMm", label: "Espaço entre linhas (mm)", sheetOnly: true },
];

export function PaperDialog({ open, onOpenChange, layout, onSubmit }: PaperDialogProps) {
  const onInvalid = useInvalidSubmit();
  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<LabelLayout>({
    resolver: zodResolver(schema),
    defaultValues: layout,
  });
  const media = watch("media");

  useEffect(() => {
    if (open) {reset(layout);}
  }, [open, layout, reset]);

  function applyPreset(id: string) {
    const preset = LABEL_PRESETS.find((p) => p.id === id);
    if (preset) {reset(preset.layout);}
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Papel e grade</DialogTitle>
          <DialogDescription>Medidas da etiqueta e de como elas ficam no papel. Os elementos que saírem da etiqueta são puxados para dentro.</DialogDescription>
        </DialogHeader>
        <form id="papel-etiqueta" noValidate onSubmit={handleSubmit((v) => onSubmit(normalizeLayout(v)), onInvalid)} className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="papel-pronto" className="text-sm font-medium">Partir de um papel pronto</label>
              <Select onValueChange={applyPreset}>
                <SelectTrigger id="papel-pronto"><SelectValue placeholder="Escolher…" /></SelectTrigger>
                <SelectContent>
                  {LABEL_PRESETS.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor="papel-tipo" className="text-sm font-medium">Tipo de papel</label>
              <Select value={media} onValueChange={(v) => setValue("media", v as LabelLayout["media"], { shouldValidate: true })}>
                <SelectTrigger id="papel-tipo"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ROLL">Rolo (impressora térmica)</SelectItem>
                  <SelectItem value="SHEET">Folha (impressora comum)</SelectItem>
                </SelectContent>
              </Select>
              {errors.media ? <p className="text-sm text-destructive">{errors.media.message}</p> : null}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {FIELDS.filter((f) => media === "SHEET" || !f.sheetOnly).map((f) => (
              <div key={f.name} className="space-y-1">
                <label htmlFor={`papel-${f.name}`} className="text-sm">{f.label}</label>
                <Input id={`papel-${f.name}`} type="number" step={f.integer ? 1 : 0.1} inputMode="decimal" {...register(f.name, { valueAsNumber: true })} />
                {errors[f.name] ? <p className="text-sm text-destructive">{errors[f.name]?.message}</p> : null}
              </div>
            ))}
          </div>
          {media === "ROLL" && (
            <p className="text-xs text-muted-foreground">
              No rolo, a largura do papel é calculada (etiquetas + espaços + margens) e cada linha de etiquetas é uma página para a impressora.
            </p>
          )}
        </form>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="submit" form="papel-etiqueta">Aplicar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
