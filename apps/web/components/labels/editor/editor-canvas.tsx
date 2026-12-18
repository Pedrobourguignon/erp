"use client";

import type { LabelVariables } from "@erp/validators";
import React, { useRef } from "react";

import type { EditorAction, EditorDraft } from "@/lib/label-editor-state";
import { PX_PER_MM } from "@/lib/label-sample";
import { cn } from "@/lib/utils";

import { LabelView } from "../label-view";

export interface EditorCanvasProps {
  draft: EditorDraft;
  selectedId: string | null;
  variables: LabelVariables;
  zoom: number;
  dispatch: (action: EditorAction) => void;
}

type Gesture = { kind: "move" | "resize"; id: string; startX: number; startY: number; x: number; y: number; w: number; h: number };

const SNAP_MM = 0.5;
const snap = (v: number, free: boolean) => (free ? v : Math.round(v / SNAP_MM) * SNAP_MM);

const ELEMENT_NAMES = { text: "Texto", barcode: "Código de barras", qrcode: "QR code", line: "Linha", box: "Caixa" } as const;

/**
 * The label at `zoom`, with a transparent handle over each element: drag to
 * move, drag the corner to resize. Positions snap to 0,5 mm; hold Alt for free
 * movement. Arrow keys, Delete and Ctrl+Z live in the page (shortcuts).
 * The paper is white in both themes, so outline and handle use a fixed blue:
 * `primary` is almost white in the dark theme and would vanish on it.
 */
export function EditorCanvas({ draft, selectedId, variables, zoom, dispatch }: EditorCanvasProps) {
  const gesture = useRef<Gesture | null>(null);
  const pxPerMm = PX_PER_MM * zoom;

  function start(event: React.PointerEvent, kind: Gesture["kind"], id: string) {
    const el = draft.elements.find((e) => e.id === id);
    if (!el) {return;}
    event.stopPropagation();
    event.preventDefault();
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    dispatch({ type: "select", id });
    dispatch({ type: "checkpoint" });
    gesture.current = { kind, id, startX: event.clientX, startY: event.clientY, x: el.x, y: el.y, w: el.w, h: el.h };
  }

  function move(event: React.PointerEvent) {
    const g = gesture.current;
    if (!g) {return;}
    const dx = (event.clientX - g.startX) / pxPerMm;
    const dy = (event.clientY - g.startY) / pxPerMm;
    if (g.kind === "move") {
      dispatch({ type: "move", id: g.id, x: snap(g.x + dx, event.altKey), y: snap(g.y + dy, event.altKey), record: false });
    } else {
      dispatch({ type: "resize", id: g.id, w: snap(g.w + dx, event.altKey), h: snap(g.h + dy, event.altKey), record: false });
    }
  }

  function end() {
    gesture.current = null;
  }

  return (
    <div
      className="relative shrink-0 shadow-lg ring-1 ring-black/20"
      style={{ width: draft.labelWidthMm * pxPerMm, height: draft.labelHeightMm * pxPerMm }}
      onPointerDown={() => dispatch({ type: "select", id: null })}
      data-testid="label-canvas"
    >
      <div className="pointer-events-none origin-top-left" style={{ transform: `scale(${zoom})` }}>
        <LabelView
          widthMm={draft.labelWidthMm}
          heightMm={draft.labelHeightMm}
          elements={draft.elements}
          variables={variables}
          className="bg-[linear-gradient(to_right,rgba(0,0,0,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,0,0,0.04)_1px,transparent_1px)] bg-size-[1mm_1mm]"
        />
      </div>
      {draft.elements.map((el) => {
        const selected = el.id === selectedId;
        return (
          <div
            key={el.id}
            role="button"
            tabIndex={0}
            aria-label={`${ELEMENT_NAMES[el.type]}${el.type === "text" ? `: ${el.content}` : ""}`}
            aria-pressed={selected}
            onPointerDown={(e) => start(e, "move", el.id)}
            onPointerMove={move}
            onPointerUp={end}
            onFocus={() => dispatch({ type: "select", id: el.id })}
            className={cn(
              "absolute cursor-move touch-none outline-hidden",
              selected ? "ring-2 ring-blue-600" : "hover:ring-1 hover:ring-blue-600/60 focus-visible:ring-2 focus-visible:ring-blue-600",
            )}
            style={{ left: el.x * pxPerMm, top: el.y * pxPerMm, width: el.w * pxPerMm, height: Math.max(el.h * pxPerMm, 4) }}
          >
            {selected ? <span
                aria-hidden
                onPointerDown={(e) => start(e, "resize", el.id)}
                onPointerMove={move}
                onPointerUp={end}
                className="absolute -bottom-1.5 -right-1.5 h-3 w-3 cursor-se-resize rounded-sm border border-white bg-blue-600 shadow-sm"
              /> : null}
          </div>
        );
      })}
    </div>
  );
}
