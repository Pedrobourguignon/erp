"use client";

import { LABEL_PRESETS, starterLabelElements } from "@erp/validators";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2, Printer, ScrollText } from "lucide-react";
import React, { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useInvalidSubmit } from "@/hooks/use-invalid-submit";
import type { LabelTemplatePayload } from "@/hooks/use-labels";
import { cn } from "@/lib/utils";

const schema = z.object({
  name: z.string().trim().min(1, "Informe o nome do modelo").max(100, "O nome tem no máximo 100 caracteres"),
  presetId: z.string().min(1, "Escolha o papel"),
});

type Values = z.infer<typeof schema>;

export interface NewTemplateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loading?: boolean;
  onSubmit: (payload: LabelTemplatePayload) => void;
}

/** The payload of a new template: the preset's paper and a starting design that fits it. */
export function templateFromPreset(name: string, presetId: string): LabelTemplatePayload {
  const preset = LABEL_PRESETS.find((p) => p.id === presetId) ?? LABEL_PRESETS[0];
  return {
    name: name.trim(),
    ...preset.layout,
    elements: starterLabelElements(preset.layout.labelWidthMm, preset.layout.labelHeightMm),
  };
}

const GROUPS = [
  { media: "ROLL", title: "Impressora térmica (rolo)", icon: ScrollText },
  { media: "SHEET", title: "Impressora comum (folha A4/Carta)", icon: Printer },
] as const;

export function NewTemplateDialog({ open, onOpenChange, loading = false, onSubmit }: NewTemplateDialogProps) {
  const onInvalid = useInvalidSubmit();
  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", presetId: LABEL_PRESETS[0].id },
  });
  const presetId = watch("presetId");

  useEffect(() => {
    if (open) {reset({ name: "", presetId: LABEL_PRESETS[0].id });}
  }, [open, reset]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Novo modelo de etiqueta</DialogTitle>
          <DialogDescription>
            Escolha o papel. Você ajusta o desenho em seguida, e as medidas podem ser mudadas depois.
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          id="novo-modelo-etiqueta"
          onSubmit={handleSubmit((v) => onSubmit(templateFromPreset(v.name, v.presetId)), onInvalid)}
          className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1"
        >
          <div className="space-y-1.5">
            <label htmlFor="modelo-nome" className="text-sm font-medium">Nome do modelo</label>
            <Input id="modelo-nome" maxLength={100} placeholder="Ex.: Gôndola, Roupas, Joias" {...register("name")} />
            {errors.name ? <p className="text-sm text-destructive">{errors.name.message}</p> : null}
          </div>
          {GROUPS.map((group) => (
            <fieldset key={group.media} className="space-y-2">
              <legend className="flex items-center gap-2 text-sm font-medium">
                <group.icon className="h-4 w-4 text-muted-foreground" /> {group.title}
              </legend>
              <div className="grid gap-2 sm:grid-cols-2" role="radiogroup">
                {LABEL_PRESETS.filter((p) => p.layout.media === group.media).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={presetId === p.id}
                    onClick={() => setValue("presetId", p.id, { shouldValidate: true })}
                    className={cn(
                      "relative rounded-md border p-3 pr-9 text-left transition-colors hover:bg-muted/60 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                      presetId === p.id && "border-primary bg-primary/10 ring-2 ring-primary hover:bg-primary/10",
                    )}
                  >
                    <span className="block text-sm font-medium">{p.name}</span>
                    <span className="block text-xs text-muted-foreground">{p.description}</span>
                    {presetId === p.id ? <CheckCircle2 aria-hidden className="absolute right-3 top-3 h-4 w-4 text-primary" /> : null}
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
          {errors.presetId ? <p className="text-sm text-destructive">{errors.presetId.message}</p> : null}
          <p className="text-xs text-muted-foreground">
            Outro tamanho? Escolha o mais parecido e ajuste as medidas em “Papel” no editor.
          </p>
        </form>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="submit" form="novo-modelo-etiqueta" disabled={loading}>
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Criar e editar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
