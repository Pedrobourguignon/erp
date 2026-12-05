"use client";

import { labelTemplateSchema } from "@erp/validators";
import React, { useCallback, useEffect, useMemo, useReducer, useState } from "react";

import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { useUpdateLabelTemplate, type LabelTemplate } from "@/hooks/use-labels";
import { shortcutAction } from "@/lib/label-editor-shortcuts";
import { editorReducer, initialEditorState, type EditorDraft } from "@/lib/label-editor-state";
import { editorZoomFor, itemLabelVariables, sampleLabelVariables } from "@/lib/label-sample";
import { getMutationErrorMessage } from "@/lib/mutation-error";

import { EditorCanvas } from "./editor-canvas";
import { EditorToolbar } from "./editor-toolbar";
import { ElementPalette } from "./element-palette";
import { ElementProperties } from "./element-properties";
import { InstallmentsPanel } from "./installments-panel";
import { LinksPanel, type LabelLinks } from "./links-panel";
import { PaperDialog } from "./paper-dialog";
import { PreviewProductPicker, type PreviewProduct } from "./preview-product-picker";
import { VariablesReference } from "./variables-reference";

export interface LabelEditorProps {
  template: LabelTemplate;
}

/** The editable part of a template: paper, grid, name and design. */
function draftOf(t: LabelTemplate): EditorDraft {
  const { name, media, pageWidthMm, pageHeightMm, labelWidthMm, labelHeightMm, columns, rows, marginTopMm, marginLeftMm, gapXMm, gapYMm, elements, installments, minInstallmentCents } = t;
  return { name, media, pageWidthMm, pageHeightMm, labelWidthMm, labelHeightMm, columns, rows, marginTopMm, marginLeftMm, gapXMm, gapYMm, elements, installments, minInstallmentCents };
}

function linksOf(t: LabelTemplate): LabelLinks {
  return { isDefault: t.isDefault, categoryIds: t.categories.map((c) => c.id), brandIds: t.brands.map((b) => b.id) };
}

export function LabelEditor({ template }: LabelEditorProps) {
  const { addToast } = useToast();
  const update = useUpdateLabelTemplate();
  const { id } = template;
  const [state, dispatch] = useReducer(editorReducer, template, (t) => initialEditorState(draftOf(t)));
  const [links, setLinks] = useState(() => linksOf(template));
  const [linksDirty, setLinksDirty] = useState(false);
  const [preview, setPreview] = useState<PreviewProduct | null>(null);
  const [zoom, setZoom] = useState(() => editorZoomFor(template.labelWidthMm, template.labelHeightMm));
  const [paperOpen, setPaperOpen] = useState(false);
  const selected = state.draft.elements.find((el) => el.id === state.selectedId) ?? null;
  const dirty = state.dirty || linksDirty;

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      // KeyboardEvent keeps key/ctrlKey on its prototype: a spread would lose them.
      const { key, ctrlKey, metaKey, shiftKey } = event;
      const target = event.target as HTMLElement | null;
      // Arrows inside an open menu, list or dialog navigate it; they do not move the element.
      if (target?.closest?.('[role="menu"],[role="listbox"],[role="dialog"]')) {return;}
      const targetTag = target?.tagName ?? "";
      const action = shortcutAction({ key, ctrlKey, metaKey, shiftKey, targetTag }, selected);
      if (!action) {return;}
      event.preventDefault();
      dispatch(action);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  useEffect(() => {
    if (!dirty) {return;}
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const onProduct = useCallback((p: PreviewProduct | null) => setPreview(p), []);
  const { installments, minInstallmentCents } = state.draft;
  const variables = useMemo(() => {
    const config = { installments, minInstallmentCents };
    return preview ? itemLabelVariables(preview.item, preview.context, config) : sampleLabelVariables(config);
  }, [preview, installments, minInstallmentCents]);

  async function save() {
    const parsed = labelTemplateSchema.safeParse(state.draft);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      if (issue.path[0] === "elements") {dispatch({ type: "select", id: state.draft.elements[Number(issue.path[1])]?.id ?? null });}
      addToast(issue.message, "error");
      return;
    }
    try {
      await update.mutateAsync({ id, ...state.draft, ...(links.isDefault && !template.isDefault ? { isDefault: true } : {}), categoryIds: links.categoryIds, brandIds: links.brandIds });
      dispatch({ type: "saved" });
      setLinksDirty(false);
      addToast("Modelo salvo.", "success");
    } catch (err) {
      addToast(getMutationErrorMessage(err, "Erro ao salvar o modelo."), "error");
    }
  }

  return (
    <div className="space-y-4">
      <EditorToolbar state={state} dirty={dirty} saving={update.isPending} zoom={zoom} onZoom={setZoom} onPaper={() => setPaperOpen(true)} onSave={save} dispatch={dispatch} />
      <div className="grid gap-4 lg:grid-cols-[12.5rem_minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-4">
          <Card className="h-fit p-3">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Adicionar</p>
            <ElementPalette dispatch={dispatch} />
          </Card>
          <Card className="h-fit p-3">
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Dados para o texto</p>
            <VariablesReference variables={variables} selected={selected} dispatch={dispatch} />
          </Card>
        </div>
        <Card className="flex min-w-0 flex-col items-center gap-4 bg-muted/40 p-4">
          <PreviewProductPicker onProduct={onProduct} />
          {/* mx-auto centres a label that fits and keeps the start reachable when it does not. */}
          <div className="flex w-full overflow-auto p-4 [&>*]:mx-auto">
            <EditorCanvas draft={state.draft} selectedId={state.selectedId} variables={variables} zoom={zoom} dispatch={dispatch} />
          </div>
          <p className="text-center text-xs text-muted-foreground">
            Arraste para mover e use o canto para redimensionar (Alt desliga o ímã de 0,5 mm). Setas ajustam, Delete remove e Ctrl+Z desfaz.
          </p>
        </Card>
        <div className="space-y-4">
          <Card className="p-4">
            {selected ? <ElementProperties element={selected} dispatch={dispatch} /> : (
              <p className="text-sm text-muted-foreground">Clique num elemento da etiqueta para editar, ou adicione um pelo painel à esquerda.</p>
            )}
          </Card>
          <Card className="p-4">
            <h3 className="mb-3 text-sm font-semibold">Preço parcelado</h3>
            <InstallmentsPanel installments={installments} minInstallmentCents={minInstallmentCents} onChange={(patch) => dispatch({ type: "layout", patch })} />
          </Card>
          <Card className="p-4">
            <h3 className="mb-3 text-sm font-semibold">Onde este modelo vale</h3>
            <LinksPanel templateId={id} links={links} savedAsDefault={template.isDefault} onChange={(l) => { setLinks(l); setLinksDirty(true); }} />
          </Card>
        </div>
      </div>
      <PaperDialog
        open={paperOpen}
        onOpenChange={setPaperOpen}
        layout={state.draft}
        onSubmit={(layout) => { dispatch({ type: "layout", patch: layout }); setPaperOpen(false); }}
      />
    </div>
  );
}
