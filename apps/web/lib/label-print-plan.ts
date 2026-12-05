import { labelSlots, paginateLabels, type LabelLayout, type LabelSlot } from "@erp/validators";

/** Past this the browser print dialog takes minutes to build the preview. */
export const MAX_LABELS_PER_PRINT = 5000;

export type PlanTemplate = LabelLayout & { id: string };

export interface PlanLine<T> {
  key: string;
  quantity: number;
  /** Resolved (category/brand/default) or overridden by the user. */
  templateId: string | null;
  data: T;
}

export interface PlacedLabel<T> {
  slot: LabelSlot;
  data: T;
}

export interface PlanGroup<TTemplate extends PlanTemplate, T> {
  template: TTemplate;
  pages: PlacedLabel<T>[][];
  labels: number;
  /** Sheets of paper for a sheet; rows of the roll for a roll. */
  sheets: number;
}

export interface PrintPlan<TTemplate extends PlanTemplate, T> {
  groups: PlanGroup<TTemplate, T>[];
  totalLabels: number;
  withoutTemplate: string[];
  tooMany: boolean;
}

/**
 * Lays the chosen labels out on paper: one group of pages per template, in
 * the order the templates first appear. `startAt` is the first free position
 * of a partially used sheet, per template.
 */
export function buildPrintPlan<TTemplate extends PlanTemplate, T>(
  lines: PlanLine<T>[],
  templates: Map<string, TTemplate>,
  startAt: Record<string, number>,
): PrintPlan<TTemplate, T> {
  const withoutTemplate: string[] = [];
  const byTemplate = new Map<string, T[]>();
  let totalLabels = 0;

  for (const line of lines) {
    const quantity = Math.max(0, Math.floor(line.quantity));
    if (quantity === 0) {continue;}
    const template = line.templateId ? templates.get(line.templateId) : undefined;
    if (!template) {
      withoutTemplate.push(line.key);
      continue;
    }
    totalLabels += quantity;
    const queue = byTemplate.get(template.id) ?? [];
    byTemplate.set(template.id, queue);
    if (totalLabels <= MAX_LABELS_PER_PRINT) {
      for (let i = 0; i < quantity; i += 1) {queue.push(line.data);}
    }
  }

  if (totalLabels > MAX_LABELS_PER_PRINT) {
    return { groups: [], totalLabels, withoutTemplate, tooMany: true };
  }

  const groups = [...byTemplate.entries()].map(([id, labels]) => {
    const template = templates.get(id) as TTemplate;
    const slots = labelSlots(template);
    const skip = template.media === "SHEET" ? startAt[id] ?? 0 : 0;
    const pages = paginateLabels(labels.length, slots.length, skip);
    let next = 0;
    return {
      template,
      labels: labels.length,
      sheets: pages.length,
      pages: pages.map((positions) => positions.map((p) => ({ slot: slots[p], data: labels[next++] }))),
    };
  });

  return { groups, totalLabels, withoutTemplate, tooMany: false };
}

/** A CSS identifier made only of safe characters — ids come from the API. */
function cssId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, "");
}

export function labelPageClass(id: string): string {
  return `label-page-${cssId(id)}`;
}

/**
 * One named `@page` per template, cut to its paper. A thermal roll gets a page
 * the size of one row of labels — the driver advances the roll per page.
 * The browser's own margins and header/footer must be off in the dialog.
 */
export function labelPageCss(templates: PlanTemplate[]): string {
  const rules = templates.map((t) => {
    const id = cssId(t.id);
    const size = `${t.pageWidthMm}mm ${t.pageHeightMm}mm`;
    return [
      `@page label-${id} { size: ${size}; margin: 0; }`,
      `.label-page-${id} { page: label-${id}; width: ${t.pageWidthMm}mm; height: ${t.pageHeightMm}mm; }`,
    ].join("\n");
  });
  return ["html, body { margin: 0; padding: 0; background: #fff; }", ...rules].join("\n");
}
