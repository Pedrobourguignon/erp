"use client";

import type { LabelElement } from "@erp/validators";
import { AlignCenter, AlignHorizontalJustifyCenter, AlignLeft, AlignRight, AlignVerticalJustifyCenter, Bold, Copy, Italic, Strikethrough, Trash2 } from "lucide-react";
import React from "react";

import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { EditorAction } from "@/lib/label-editor-state";
import { cn } from "@/lib/utils";

import { ContentField } from "./content-field";
import { MmField } from "./mm-field";

/*
 * Live controls, not a react-hook-form: every change is applied to the label
 * at once (and undoable), and the whole template is validated by the shared
 * schema when it is saved.
 */

export interface ElementPropertiesProps {
  element: LabelElement;
  dispatch: (action: EditorAction) => void;
}

const TITLES = { text: "Texto", barcode: "Código de barras", qrcode: "QR code", line: "Linha", box: "Caixa" } as const;

function Toggle({ active, label, onClick, children }: { active: boolean; label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Button type="button" variant={active ? "secondary" : "ghost"} size="icon" className={cn("h-8 w-8", active && "ring-1 ring-primary")} aria-pressed={active} aria-label={label} title={label} onClick={onClick}>
      {children}
    </Button>
  );
}

function TextProperties({ element: el, set }: { element: Extract<LabelElement, { type: "text" }>; set: (patch: Partial<LabelElement>) => void }) {
  return (
    <>
      <ContentField id={`conteudo-${el.id}`} value={el.content} onChange={(content) => set({ content })} />
      <div className="grid grid-cols-2 gap-2">
        <MmField id={`fonte-${el.id}`} label="Tamanho da fonte" value={el.fontSize} step={1} min={4} max={96} suffix="pt" onChange={(fontSize) => set({ fontSize })} />
      </div>
      <div className="flex flex-wrap gap-1">
        <Toggle active={el.bold} label="Negrito" onClick={() => set({ bold: !el.bold })}><Bold className="h-4 w-4" /></Toggle>
        <Toggle active={Boolean(el.italic)} label="Itálico" onClick={() => set({ italic: !el.italic })}><Italic className="h-4 w-4" /></Toggle>
        <Toggle active={Boolean(el.strike)} label="Riscado (preço “de”)" onClick={() => set({ strike: !el.strike })}><Strikethrough className="h-4 w-4" /></Toggle>
        <span className="mx-1 w-px bg-border" />
        <Toggle active={el.align === "left"} label="Alinhar à esquerda" onClick={() => set({ align: "left" })}><AlignLeft className="h-4 w-4" /></Toggle>
        <Toggle active={el.align === "center"} label="Centralizar texto" onClick={() => set({ align: "center" })}><AlignCenter className="h-4 w-4" /></Toggle>
        <Toggle active={el.align === "right"} label="Alinhar à direita" onClick={() => set({ align: "right" })}><AlignRight className="h-4 w-4" /></Toggle>
      </div>
    </>
  );
}

function BarcodeProperties({ element: el, set }: { element: Extract<LabelElement, { type: "barcode" }>; set: (patch: Partial<LabelElement>) => void }) {
  return (
    <>
      <div className="space-y-1">
        <label htmlFor={`fonte-codigo-${el.id}`} className="text-xs text-muted-foreground">Código impresso</label>
        <Select value={el.source} onValueChange={(source) => set({ source: source as "ean" | "sku" })}>
          <SelectTrigger id={`fonte-codigo-${el.id}`} className="h-8"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ean">EAN (código de barras do produto)</SelectItem>
            <SelectItem value="sku">SKU (código interno)</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          EAN válido sai como EAN-13/EAN-8; o resto, como Code 128. Produto sem o código sai sem as barras.
        </p>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={el.showText} onChange={(e) => set({ showText: e.target.checked })} className="h-4 w-4" />
        Mostrar os números embaixo
      </label>
    </>
  );
}

export function ElementProperties({ element, dispatch }: ElementPropertiesProps) {
  const set = (patch: Partial<LabelElement>) => dispatch({ type: "update", id: element.id, patch });
  const geometry = [
    { key: "x", label: "Esquerda" }, { key: "y", label: "Topo" }, { key: "w", label: "Largura" }, { key: "h", label: "Altura" },
  ] as const;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{TITLES[element.type]}</h3>
        <div className="flex gap-1">
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="Duplicar elemento" title="Duplicar (Ctrl+D)" onClick={() => dispatch({ type: "duplicate", id: element.id })}>
            <Copy className="h-4 w-4" />
          </Button>
          <Button type="button" variant="ghost" action="delete" size="icon" className="h-8 w-8" aria-label="Remover elemento" title="Remover (Delete)" onClick={() => dispatch({ type: "remove", id: element.id })}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {geometry.map((g) => (
          <MmField key={g.key} id={`${g.key}-${element.id}`} label={g.label} value={element[g.key]} step={0.5} onChange={(v) => set({ [g.key]: v })} />
        ))}
      </div>
      <div role="group" aria-labelledby={`centralizar-${element.id}`} className="space-y-1">
        <p id={`centralizar-${element.id}`} className="text-xs text-muted-foreground">Centralizar na etiqueta</p>
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" size="sm" aria-label="Centralizar na horizontal" onClick={() => dispatch({ type: "center", id: element.id, axis: "horizontal" })}>
            <AlignHorizontalJustifyCenter className="mr-2 h-4 w-4" />Horizontal
          </Button>
          <Button type="button" variant="outline" size="sm" aria-label="Centralizar na vertical" onClick={() => dispatch({ type: "center", id: element.id, axis: "vertical" })}>
            <AlignVerticalJustifyCenter className="mr-2 h-4 w-4" />Vertical
          </Button>
        </div>
      </div>
      {element.type === "text" && <TextProperties element={element} set={set} />}
      {element.type === "barcode" && <BarcodeProperties element={element} set={set} />}
      {element.type === "qrcode" && <ContentField id={`qr-${element.id}`} value={element.content} onChange={(content) => set({ content })} />}
      {element.type === "box" && (
        <MmField id={`borda-${element.id}`} label="Espessura da borda" value={element.borderWidth} step={0.1} min={0.1} max={5} onChange={(borderWidth) => set({ borderWidth })} />
      )}
    </div>
  );
}
