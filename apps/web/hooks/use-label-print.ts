"use client";

import type { LabelItemResponse, LabelSuggestionLine } from "@erp/shared-types";
import type { LabelInstallments } from "@erp/validators";
import { useCallback, useEffect, useMemo, useState } from "react";

import type { PrintableTemplate } from "@/components/labels/label-pages";
import { AUTO_TEMPLATE, toPlanLines, withStockQuantities } from "@/lib/label-print-lines";
import { buildPrintPlan } from "@/lib/label-print-plan";

import { useLabelItems, useLabelTemplates } from "./use-labels";

const DEFAULT_QUANTITY = 1;

/**
 * The state of the bulk print screen: what was picked, how many of each, in
 * which template, and the resulting pages. Lines come from the API (variants
 * expanded, template resolved); the choices stay here until printed.
 */
export function useLabelPrint(initialProductIds: string[]) {
  const [productIds, setProductIds] = useState<string[]>(() => [...new Set(initialProductIds)]);
  const [removedKeys, setRemovedKeys] = useState<Set<string>>(new Set());
  const [warehouseId, setWarehouseId] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [batchTemplate, setBatchTemplate] = useState(AUTO_TEMPLATE);
  const [startAt, setStartAt] = useState<Record<string, number>>({});
  // From a source (entries, price changes, queue): the suggested quantity, per line key or per product.
  const [suggested, setSuggested] = useState<Record<string, number>>({});
  // A product that came in through one variant prints only the variants that came in.
  const [onlyKeys, setOnlyKeys] = useState<Record<string, string[]>>({});
  const [queueLineKeys, setQueueLineKeys] = useState<string[]>([]);

  const templatesQuery = useLabelTemplates();
  const itemsQuery = useLabelItems(
    productIds.length > 0 ? { productIds, ...(warehouseId ? { warehouseId } : {}) } : null,
  );

  const items = useMemo(
    () => (productIds.length ? itemsQuery.data?.items ?? [] : []).filter(
      (i) => !removedKeys.has(i.key) && (!onlyKeys[i.productId] || onlyKeys[i.productId].includes(i.key)),
    ),
    [itemsQuery.data, removedKeys, onlyKeys, productIds.length],
  );

  // A line seen for the first time starts with its suggestion, or one label; a typed quantity is never reset.
  useEffect(() => {
    setQuantities((current) => {
      const missing = items.filter((i) => current[i.key] === undefined);
      if (missing.length === 0) {return current;}
      const initial = (i: LabelItemResponse) => suggested[i.key] ?? suggested[i.productId] ?? DEFAULT_QUANTITY;
      return { ...current, ...Object.fromEntries(missing.map((i) => [i.key, initial(i)])) };
    });
  }, [items, suggested]);

  const queueKeys = useMemo(
    () => queueLineKeys.filter((key) => items.some((i) => i.key === key || i.productId === key)),
    [queueLineKeys, items],
  );

  const templates = useMemo(() => templatesQuery.data ?? [], [templatesQuery.data]);
  const plan = useMemo(() => {
    const context = itemsQuery.data ?? { companyName: "", todayKey: "" };
    const byId = new Map<string, PrintableTemplate & LabelInstallments>(templates.map((t) => [t.id, t]));
    const lines = toPlanLines(items, quantities, overrides, batchTemplate, context, (id) => (id ? byId.get(id) : undefined));
    return buildPrintPlan(lines, byId, startAt);
  }, [items, quantities, overrides, batchTemplate, templates, startAt, itemsQuery.data]);

  const addProducts = useCallback((ids: string[]) => {
    setProductIds((current) => [...new Set([...current, ...ids])]);
    setRemovedKeys((current) => new Set([...current].filter((key) => !ids.some((id) => belongsTo(key, id)))));
    setOnlyKeys((current) => Object.fromEntries(Object.entries(current).filter(([id]) => !ids.includes(id))));
  }, []);

  /** Lines from a source: each with its quantity, a variant line only for that variant. */
  const addLines = useCallback((lines: LabelSuggestionLine[], options: { fromQueue?: boolean } = {}) => {
    const covered = (key: string) => lines.some((l) => (l.variantId ? key === l.key : belongsTo(key, l.productId)));
    setProductIds((current) => [...new Set([...current, ...lines.map((l) => l.productId)])]);
    setRemovedKeys((current) => new Set([...current].filter((key) => !covered(key))));
    setOnlyKeys((current) => restrictToVariants(current, lines, productIds));
    const withQuantity = lines.filter((l) => l.quantity !== null);
    setSuggested((current) => ({ ...current, ...Object.fromEntries(withQuantity.map((l) => [l.key, l.quantity as number])) }));
    // Forget the quantity of the lines a suggestion replaces, so the effect above sets it again.
    setQuantities((current) => Object.fromEntries(
      Object.entries(current).filter(([key]) => !withQuantity.some((l) => (l.variantId ? key === l.key : belongsTo(key, l.productId)))),
    ));
    if (options.fromQueue) {setQueueLineKeys((current) => [...new Set([...current, ...lines.map((l) => l.key)])]);}
  }, [productIds]);

  const removeItem = useCallback((item: LabelItemResponse) => {
    const siblings = items.filter((i) => i.productId === item.productId && i.key !== item.key);
    if (siblings.length === 0) {
      setProductIds((current) => current.filter((id) => id !== item.productId));
    } else {
      setRemovedKeys((current) => new Set([...current, item.key]));
    }
  }, [items]);

  return {
    items,
    templates,
    plan,
    quantities,
    overrides,
    batchTemplate,
    warehouseId,
    startAt,
    isLoading: itemsQuery.isLoading || templatesQuery.isLoading,
    error: itemsQuery.error,
    templatesError: templatesQuery.error,
    queueKeys,
    addProducts,
    addLines,
    removeItem,
    setWarehouseId,
    setBatchTemplate,
    setQuantity: (key: string, quantity: number) => setQuantities((q) => ({ ...q, [key]: quantity })),
    setOverride: (key: string, templateId: string | null) =>
      setOverrides(({ [key]: _old, ...rest }) => (templateId ? { ...rest, [key]: templateId } : rest)),
    setStartAt: (templateId: string, position: number) => setStartAt((s) => ({ ...s, [templateId]: position })),
    applySameQuantity: (quantity: number) => setQuantities(Object.fromEntries(items.map((i) => [i.key, quantity]))),
    applyStockQuantities: () => setQuantities(withStockQuantities(items)),
    clear: () => {
      setProductIds([]);
      setRemovedKeys(new Set());
      setQuantities({});
      setOverrides({});
      setSuggested({});
      setOnlyKeys({});
      setQueueLineKeys([]);
    },
  };
}

/** `key` is the product itself or one of its variants. */
function belongsTo(key: string, productId: string): boolean {
  return key === productId || key.startsWith(`${productId}:`);
}

/**
 * A product new to the batch that arrives only through variant lines prints
 * only those variants. A product line, or a product already picked by hand,
 * lifts the restriction.
 */
function restrictToVariants(
  current: Record<string, string[]>,
  lines: LabelSuggestionLine[],
  alreadyPicked: string[],
): Record<string, string[]> {
  const next = { ...current };
  for (const productId of new Set(lines.map((l) => l.productId))) {
    const own = lines.filter((l) => l.productId === productId);
    const unrestricted = own.some((l) => !l.variantId) || (alreadyPicked.includes(productId) && !current[productId]);
    if (unrestricted) {
      delete next[productId];
    } else {
      next[productId] = [...new Set([...(current[productId] ?? []), ...own.map((l) => l.key)])];
    }
  }
  return next;
}
