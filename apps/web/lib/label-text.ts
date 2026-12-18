/**
 * True when the text has variables and every one of them came back empty.
 * "De {{precoDe}}" with no old price prints nothing — a lone "De" on the shelf
 * reads as a broken label. A text with no variable is always printed.
 */
export function isEmptyLabelText(template: string, variables: Partial<Record<string, string>>): boolean {
  const keys = [...template.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]);
  return keys.length > 0 && keys.every((key) => !(variables[key] ?? "").trim());
}

/** Line height of a label text, as a multiple of the font size. */
export const LABEL_LINE_HEIGHT = 1.15;
const MM_PER_POINT = 25.4 / 72;
/** A box a hair short of one more line still gets it: only blank leading is lost. */
const LINE_TOLERANCE = 0.05;

/**
 * How many lines fit a text box. The height is the only limit: the "…" shows
 * up when the box ends, on the screen, on paper and in the ZPL alike.
 */
export function labelTextLines(heightMm: number, fontSizePt: number): number {
  const lineMm = fontSizePt * MM_PER_POINT * LABEL_LINE_HEIGHT;
  return Math.max(1, Math.floor(heightMm / lineMm + LINE_TOLERANCE));
}
