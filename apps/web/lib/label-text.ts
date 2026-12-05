/**
 * True when the text has variables and every one of them came back empty.
 * "De {{precoDe}}" with no old price prints nothing — a lone "De" on the shelf
 * reads as a broken label. A text with no variable is always printed.
 */
export function isEmptyLabelText(template: string, variables: Partial<Record<string, string>>): boolean {
  const keys = [...template.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]);
  return keys.length > 0 && keys.every((key) => !(variables[key] ?? "").trim());
}
