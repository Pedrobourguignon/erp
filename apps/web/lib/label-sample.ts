import type { LabelItemResponse } from "@erp/shared-types";
import {
  LABEL_VARIABLES,
  buildLabelVariables,
  type LabelContext,
  type LabelInstallments,
  type LabelTemplateData,
  type LabelVariables,
} from "@erp/validators";

/** What every variable shows while there is no real product: the examples of the variable list. */
export const SAMPLE_LABEL_VARIABLES = Object.fromEntries(
  LABEL_VARIABLES.map((v) => [v.key, v.example]),
) as LabelVariables;

/** The sample price (R$ 69,90, on sale from R$ 89,90) split in the template's installments. */
export function sampleLabelVariables(installments: LabelInstallments): LabelVariables {
  const { parcelado, parcelas, parcela } = buildLabelVariables(
    { name: "", sku: "", ean: null, salePrice: 89.9, promoPrice: 69.9, categoryName: null, brandName: null, variantName: null },
    { companyName: "", todayKey: "2026-12-05" },
    installments,
  );
  return { ...SAMPLE_LABEL_VARIABLES, parcelado, parcelas, parcela };
}

/** "Térmica 40 × 25 mm · 2 colunas" / "Folha 210 × 297 mm · 65 por folha" */
export function describeLabelPaper(t: Pick<LabelTemplateData, "media" | "labelWidthMm" | "labelHeightMm" | "columns" | "rows" | "pageWidthMm" | "pageHeightMm">): string {
  const mm = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  const label = `${mm(t.labelWidthMm)} × ${mm(t.labelHeightMm)} mm`;
  if (t.media === "ROLL") {
    return t.columns > 1 ? `Térmica ${label} · ${t.columns} colunas` : `Térmica ${label}`;
  }
  return `Folha ${mm(t.pageWidthMm)} × ${mm(t.pageHeightMm)} mm · ${t.columns * t.rows} por folha de ${label}`;
}

/** CSS pixels per millimetre (96 dpi). */
export const PX_PER_MM = 96 / 25.4;

/** Scale that fits a `w × h` mm label inside a `maxW × maxH` px box, never enlarging past `max`. */
export function fitScale(wMm: number, hMm: number, maxWPx: number, maxHPx: number, max = 3): number {
  return Math.min(max, maxWPx / (wMm * PX_PER_MM), maxHPx / (hMm * PX_PER_MM));
}

/** The variables of one printable line, as `POST /labels/items` returns it. */
export function itemLabelVariables(
  item: LabelItemResponse,
  context: LabelContext,
  installments?: LabelInstallments,
): LabelVariables {
  return buildLabelVariables(
    {
      name: item.name,
      sku: item.sku,
      ean: item.ean,
      salePrice: item.salePrice,
      promoPrice: item.promoPrice,
      categoryName: item.categoryName,
      brandName: item.brandName,
      variantName: item.variantName,
    },
    context,
    installments,
  );
}

export const EDITOR_ZOOMS = [1, 1.5, 2, 3, 4];

/** Room the editor canvas has on a laptop screen, in CSS pixels. */
const EDITOR_ROOM_PX = { width: 520, height: 420 };

/** The largest zoom at which the whole label still fits the editor. */
export function editorZoomFor(widthMm: number, heightMm: number): number {
  const fits = EDITOR_ZOOMS.filter(
    (z) => widthMm * PX_PER_MM * z <= EDITOR_ROOM_PX.width && heightMm * PX_PER_MM * z <= EDITOR_ROOM_PX.height,
  );
  return fits[fits.length - 1] ?? EDITOR_ZOOMS[0];
}
