"use client";

import { ArrowLeft, Loader2, Redo2, Ruler, Save, Undo2, ZoomIn, ZoomOut } from "lucide-react";
import Link from "next/link";
import React from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { EditorAction, EditorState } from "@/lib/label-editor-state";
import { EDITOR_ZOOMS as ZOOMS, describeLabelPaper } from "@/lib/label-sample";

export interface EditorToolbarProps {
  state: EditorState;
  dirty: boolean;
  saving: boolean;
  zoom: number;
  onZoom: (zoom: number) => void;
  onPaper: () => void;
  onSave: () => void;
  dispatch: (action: EditorAction) => void;
}


export function EditorToolbar({ state, dirty, saving, zoom, onZoom, onPaper, onSave, dispatch }: EditorToolbarProps) {
  const zoomIndex = ZOOMS.indexOf(zoom);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="ghost" size="icon" asChild className="shrink-0">
        <Link href="/estoque/etiquetas" aria-label="Voltar aos modelos"><ArrowLeft className="h-4 w-4" /></Link>
      </Button>
      <div className="min-w-0 flex-1 basis-56">
        <label htmlFor="modelo-nome-editor" className="sr-only">Nome do modelo</label>
        <Input
          id="modelo-nome-editor"
          maxLength={100}
          value={state.draft.name}
          onChange={(e) => dispatch({ type: "layout", patch: { name: e.target.value } })}
          className="h-9 text-base font-semibold"
        />
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {describeLabelPaper(state.draft)}{dirty ? " · alterações não salvas" : ""}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <Button variant="ghost" size="icon" aria-label="Desfazer (Ctrl+Z)" title="Desfazer (Ctrl+Z)" disabled={state.past.length === 0} onClick={() => dispatch({ type: "undo" })}>
          <Undo2 className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Refazer (Ctrl+Shift+Z)" title="Refazer (Ctrl+Shift+Z)" disabled={state.future.length === 0} onClick={() => dispatch({ type: "redo" })}>
          <Redo2 className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Diminuir zoom" disabled={zoomIndex <= 0} onClick={() => onZoom(ZOOMS[zoomIndex - 1])}>
          <ZoomOut className="h-4 w-4" />
        </Button>
        <span className="w-12 text-center text-xs tabular-nums text-muted-foreground">{Math.round(zoom * 100)}%</span>
        <Button variant="ghost" size="icon" aria-label="Aumentar zoom" disabled={zoomIndex >= ZOOMS.length - 1} onClick={() => onZoom(ZOOMS[zoomIndex + 1])}>
          <ZoomIn className="h-4 w-4" />
        </Button>
        <Button variant="outline" onClick={onPaper}><Ruler className="mr-2 h-4 w-4" />Papel</Button>
        <Button onClick={onSave} disabled={saving || !dirty}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Salvar
        </Button>
      </div>
    </div>
  );
}
