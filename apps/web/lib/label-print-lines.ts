import type { LabelItemResponse } from "@erp/shared-types";
import type { LabelContext, LabelInstallments, LabelVariables } from "@erp/validators";

import type { PlanLine } from "./label-print-plan";
import { itemLabelVariables } from "./label-sample";

/** Sentinel of the batch-wide choice "each product by its category/brand/default". */
export const AUTO_TEMPLATE = "__auto";

/** Line override, then batch override, then what the API resolved. */
export function chosenTemplateId(
  item: LabelItemResponse,
  lineOverrides: Record<string, string>,
  batchTemplate: string,
): string | null {
  return lineOverrides[item.key] ?? (batchTemplate !== AUTO_TEMPLATE ? batchTemplate : item.templateId);
}

export function toPlanLines(
  items: LabelItemResponse[],
  quantities: Record<string, number>,
  lineOverrides: Record<string, string>,
  batchTemplate: string,
  context: LabelContext,
  /** The installments of a template: `{{parcelado}}` depends on the template the line prints with. */
  installmentsOf: (templateId: string | null) => LabelInstallments | undefined = () => undefined,
): PlanLine<LabelVariables>[] {
  return items.map((item) => {
    const templateId = chosenTemplateId(item, lineOverrides, batchTemplate);
    return {
      key: item.key,
      quantity: quantities[item.key] ?? 0,
      templateId,
      data: itemLabelVariables(item, context, installmentsOf(templateId)),
    };
  });
}

/** "Quantidade = estoque": one label per unit on hand. */
export function withStockQuantities(items: LabelItemResponse[]): Record<string, number> {
  return Object.fromEntries(items.map((item) => [item.key, item.stock]));
}
