"use client";

import { LABEL_VARIABLES, type LabelElement, type LabelVariables } from "@erp/validators";
import React from "react";

import type { EditorAction } from "@/lib/label-editor-state";

export interface VariablesReferenceProps {
  /** What each field prints for the product in the preview (or the sample). */
  variables: LabelVariables;
  selected: LabelElement | null;
  dispatch: (action: EditorAction) => void;
}

/**
 * Every `{{campo}}` a text can use, what it means and what it prints right
 * now. A click puts it on the label: at the end of the selected text, or as a
 * new text when none is selected.
 */
export function VariablesReference({ variables, selected, dispatch }: VariablesReferenceProps) {
  function use(key: string) {
    const token = `{{${key}}}`;
    if (selected?.type === "text") {
      const content = selected.content.trimEnd();
      dispatch({ type: "update", id: selected.id, patch: { content: content ? `${content} ${token}` : token } });
    } else {
      dispatch({ type: "add", elementType: "text", patch: { content: token } });
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">
        {selected?.type === "text" ? "Clique para pôr no texto selecionado." : "Clique para pôr na etiqueta, ou escreva o campo num texto."}
      </p>
      <ul className="space-y-1">
        {LABEL_VARIABLES.map((v) => {
          const value = variables[v.key]?.trim();
          return (
            <li key={v.key}>
              <button
                type="button"
                onClick={() => use(v.key)}
                className="w-full min-w-0 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              >
                <code className="block truncate text-xs font-semibold text-primary">{`{{${v.key}}}`}</code>
                <span className="block truncate text-xs">{v.label}</span>
                <span className={value ? "block truncate text-xs text-muted-foreground" : "block truncate text-xs italic text-muted-foreground"}>
                  {value ? `→ ${value}` : "→ vazio neste produto"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
