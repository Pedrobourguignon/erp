import type { LabelElement, LabelElementType, LabelLayout } from "@erp/validators";

export type EditorDraft = LabelLayout & { name: string; elements: LabelElement[]; installments: number; minInstallmentCents: number };

export interface EditorState {
  draft: EditorDraft;
  selectedId: string | null;
  past: EditorDraft[];
  future: EditorDraft[];
  dirty: boolean;
}

export type EditorAction =
  | { type: "add"; elementType: LabelElementType; patch?: Partial<LabelElement> }
  | { type: "select"; id: string | null }
  | { type: "move"; id: string; x: number; y: number; record?: boolean }
  | { type: "resize"; id: string; w: number; h: number; record?: boolean }
  | { type: "center"; id: string; axis: "horizontal" | "vertical" }
  | { type: "update"; id: string; patch: Partial<LabelElement> }
  | { type: "duplicate"; id: string }
  | { type: "remove"; id: string }
  | { type: "layout"; patch: Partial<EditorDraft> }
  | { type: "checkpoint" }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "saved" };

const HISTORY_LIMIT = 50;
const MIN_SIZE_MM = 1;
const round1 = (v: number) => Math.round(v * 10) / 10;
const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), Math.max(min, max));

export function initialEditorState(draft: EditorDraft): EditorState {
  return { draft, selectedId: null, past: [], future: [], dirty: false };
}

let counter = 0;
function newId(): string {
  counter += 1;
  return `el-${Date.now().toString(36)}-${counter}`;
}

/** A new element of `type`, sized for the label it goes into. */
function newElement(type: LabelElementType, w: number, h: number): LabelElement {
  const base = { id: newId(), x: 1, y: 1 };
  const inner = round1(Math.max(MIN_SIZE_MM, w - 2));
  switch (type) {
    case "text":
      return { ...base, type, w: inner, h: round1(Math.min(6, h - 2)), content: "{{nome}}", fontSize: 8, bold: false, align: "left" };
    case "barcode":
      return { ...base, type, w: inner, h: round1(Math.max(MIN_SIZE_MM, Math.min(12, h - 2))), source: "ean", showText: true };
    case "qrcode": {
      const side = round1(Math.max(MIN_SIZE_MM, Math.min(15, w - 2, h - 2)));
      return { ...base, type, w: side, h: side, content: "{{sku}}" };
    }
    case "line":
      return { ...base, type, w: inner, h: 0.3 };
    case "box":
      return { ...base, type, w: inner, h: round1(Math.max(MIN_SIZE_MM, h - 2)), borderWidth: 0.3 };
  }
}

const overlaps = (a: LabelElement, b: LabelElement) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * The first height, from the top, where the new element does not cover
 * another one. A box is a frame drawn around the others, so it is not in the
 * way. With no room left, the element stays where it is, selected, to be moved.
 */
function freeSpot(el: LabelElement, others: LabelElement[], h: number): LabelElement {
  const inTheWay = others.filter((o) => o.type !== "box");
  if (el.type === "box" || !inTheWay.some((o) => overlaps(el, o))) {return el;}
  for (let y = 0; y + el.h <= h; y = round1(y + 0.5)) {
    const candidate = { ...el, y };
    if (!inTheWay.some((o) => overlaps(candidate, o))) {return candidate;}
  }
  return el;
}

/** Puts an element back inside a label of `w × h`, shrinking it if it is larger. */
function fit(el: LabelElement, w: number, h: number): LabelElement {
  const width = round1(clamp(el.w, Math.min(MIN_SIZE_MM, el.w), w));
  const height = round1(clamp(el.h, Math.min(MIN_SIZE_MM, el.h), h));
  return { ...el, w: width, h: height, x: round1(clamp(el.x, 0, w - width)), y: round1(clamp(el.y, 0, h - height)) };
}

function commit(state: EditorState, draft: EditorDraft, record = true): EditorState {
  const past = record ? [...state.past, state.draft].slice(-HISTORY_LIMIT) : state.past;
  return { ...state, draft, past, future: record ? [] : state.future, dirty: true };
}

function mapElement(state: EditorState, id: string, fn: (el: LabelElement) => LabelElement, record = true): EditorState {
  const elements = state.draft.elements.map((el) => (el.id === id ? fn(el) : el));
  return commit(state, { ...state.draft, elements }, record);
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  const { labelWidthMm: W, labelHeightMm: H } = state.draft;
  switch (action.type) {
    case "add": {
      const el = freeSpot(fit({ ...newElement(action.elementType, W, H), ...action.patch } as LabelElement, W, H), state.draft.elements, H);
      return { ...commit(state, { ...state.draft, elements: [...state.draft.elements, el] }), selectedId: el.id };
    }
    case "select":
      return { ...state, selectedId: action.id };
    case "move":
      return mapElement(state, action.id, (el) => ({
        ...el, x: round1(clamp(action.x, 0, W - el.w)), y: round1(clamp(action.y, 0, H - el.h)),
      }), action.record);
    case "resize":
      return mapElement(state, action.id, (el) => ({
        ...el,
        w: round1(clamp(action.w, MIN_SIZE_MM, W - el.x)),
        h: round1(clamp(action.h, el.type === "line" ? 0.1 : MIN_SIZE_MM, H - el.y)),
      }), action.record);
    case "center":
      return mapElement(state, action.id, (el) => (
        action.axis === "horizontal" ? { ...el, x: round1((W - el.w) / 2) } : { ...el, y: round1((H - el.h) / 2) }
      ));
    case "update":
      return mapElement(state, action.id, (el) => fit({ ...el, ...action.patch } as LabelElement, W, H));
    case "duplicate": {
      const source = state.draft.elements.find((el) => el.id === action.id);
      if (!source) {return state;}
      const copy = fit({ ...source, id: newId(), x: source.x + 1, y: source.y + 1 }, W, H);
      return { ...commit(state, { ...state.draft, elements: [...state.draft.elements, copy] }), selectedId: copy.id };
    }
    case "remove":
      return {
        ...commit(state, { ...state.draft, elements: state.draft.elements.filter((el) => el.id !== action.id) }),
        selectedId: state.selectedId === action.id ? null : state.selectedId,
      };
    case "layout": {
      const next = { ...state.draft, ...action.patch };
      const elements = next.elements.map((el) => fit(el, next.labelWidthMm, next.labelHeightMm));
      return commit(state, { ...next, elements });
    }
    case "checkpoint":
      return { ...state, past: [...state.past, state.draft].slice(-HISTORY_LIMIT), future: [] };
    case "undo": {
      const previous = state.past[state.past.length - 1];
      if (!previous) {return state;}
      return { ...state, draft: previous, past: state.past.slice(0, -1), future: [state.draft, ...state.future], dirty: true };
    }
    case "redo": {
      const [next, ...rest] = state.future;
      if (!next) {return state;}
      return { ...state, draft: next, past: [...state.past, state.draft], future: rest, dirty: true };
    }
    case "saved":
      return { ...state, dirty: false };
  }
}
