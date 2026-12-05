import type { LabelElement } from "@erp/validators";

import type { EditorAction } from "./label-editor-state";

export interface ShortcutKey {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  /** `tagName` of the event target — typing in a field is not a shortcut. */
  targetTag: string;
}

const NUDGE_MM = 0.5;
const BIG_NUDGE_MM = 5;
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
const EDITABLE = new Set(["INPUT", "TEXTAREA", "SELECT"]);

/** The editor action a key press means, or null when it means nothing here. */
export function shortcutAction(event: ShortcutKey, selected: LabelElement | null): EditorAction | null {
  if (EDITABLE.has(event.targetTag)) {return null;}
  const mod = event.ctrlKey || event.metaKey;
  const key = event.key.toLowerCase();

  if (mod && key === "z") {return { type: event.shiftKey ? "redo" : "undo" };}
  if (mod && key === "y") {return { type: "redo" };}
  if (!selected) {return null;}

  if (mod && key === "d") {return { type: "duplicate", id: selected.id };}
  if (event.key === "Delete" || event.key === "Backspace") {return { type: "remove", id: selected.id };}
  if (event.key === "Escape") {return { type: "select", id: null };}

  const arrow = ARROWS[event.key];
  if (arrow) {
    const step = event.shiftKey ? BIG_NUDGE_MM : NUDGE_MM;
    return { type: "move", id: selected.id, x: selected.x + arrow[0] * step, y: selected.y + arrow[1] * step };
  }
  return null;
}
