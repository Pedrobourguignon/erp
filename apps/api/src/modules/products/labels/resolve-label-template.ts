/** Which template each category and brand prints with, plus the category tree. */
export interface LabelTemplateRouting {
  parentOf: Map<string, string | null>;
  byCategory: Map<string, string>;
  byBrand: Map<string, string>;
  defaultTemplateId: string | null;
}

export type LabelTemplateSource = 'category' | 'brand' | 'default';

export interface ResolvedLabelTemplate {
  templateId: string | null;
  source: LabelTemplateSource | null;
}

/**
 * The template a product prints with: its category or the nearest ancestor
 * that has one, then its brand, then the company default.
 */
export function resolveLabelTemplate(
  product: { categoryId: string | null; brandId: string | null },
  routing: LabelTemplateRouting,
): ResolvedLabelTemplate {
  const visited = new Set<string>();
  let current = product.categoryId;
  // The schema does not prevent a parentId cycle; the visited set does.
  while (current && !visited.has(current)) {
    visited.add(current);
    const templateId = routing.byCategory.get(current);
    if (templateId) return { templateId, source: 'category' };
    current = routing.parentOf.get(current) ?? null;
  }

  const brandTemplate = product.brandId ? routing.byBrand.get(product.brandId) : undefined;
  if (brandTemplate) return { templateId: brandTemplate, source: 'brand' };

  if (routing.defaultTemplateId) return { templateId: routing.defaultTemplateId, source: 'default' };
  return { templateId: null, source: null };
}
