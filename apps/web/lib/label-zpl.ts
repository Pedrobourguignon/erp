import {
  barcodeSymbology,
  interpolateLabelText,
  type LabelElement,
  type LabelVariables,
} from "@erp/validators";

import type { PrintableTemplate } from "@/components/labels/label-pages";

import type { PlanGroup } from "./label-print-plan";
import { isEmptyLabelText, labelTextLines } from "./label-text";

/**
 * ZPL for thermal roll printers (Zebra, and Elgin/Argox in ZPL emulation): the
 * printer draws the text with its own scalable font and the barcode with its
 * own encoder, which is sharper and faster than an image from the browser
 * driver. What it cannot do is what the font lacks — no bold, no italics.
 */

export const ZPL_DPIS = [203, 300] as const;
export type ZplDpi = (typeof ZPL_DPIS)[number];

export interface ZplOptions {
  dpi: ZplDpi;
  /** Calibration of this computer, in mm (same as the browser print). */
  offset: { x: number; y: number };
}

const MM_PER_INCH = 25.4;
const MM_PER_POINT = MM_PER_INCH / 72;
/** Room for the digits a barcode prints under its bars. */
const BARCODE_TEXT_MM = 3;
/** A scalable-font glyph is a bit over half its height wide. */
const GLYPH_WIDTH_RATIO = 0.55;

export function mmToDots(mm: number, dpi: number): number {
  return Math.round((mm * dpi) / MM_PER_INCH);
}

/** `^FH_` turns `_5E` back into `^`: the field can then carry any character. */
function escapeField(text: string): string {
  return text.replace(/_/g, "_5F").replace(/\^/g, "_5E").replace(/~/g, "_7E");
}

const FB_ALIGN = { left: "L", center: "C", right: "R" } as const;

/** Modules of each symbology, quiet zone excluded, to size the narrow bar. */
function barcodeModules(symbology: "ean13" | "ean8" | "code128", value: string): number {
  if (symbology === "ean13") {return 95;}
  if (symbology === "ean8") {return 67;}
  return 11 * (value.length + 3) + 2;
}

/** QR version for a byte payload at error level M, as its side in modules. */
function qrModules(length: number): number {
  const capacity = [14, 26, 42, 62, 84, 106, 122, 152, 180, 213];
  const version = capacity.findIndex((c) => length <= c);
  return 17 + 4 * (version === -1 ? 14 : version + 1);
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function textZpl(el: Extract<LabelElement, { type: "text" }>, x: number, y: number, vars: LabelVariables, dpi: number): string {
  const text = interpolateLabelText(el.content, vars);
  if (isEmptyLabelText(el.content, vars) || text.trim() === "") {return "";}
  const font = mmToDots(el.fontSize * MM_PER_POINT, dpi);
  const w = mmToDots(el.w, dpi);
  const body = escapeField(text).replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\&");
  let out = `^FO${x},${y}^A0N,${font},${font}^FB${w},${labelTextLines(el.h, el.fontSize)},0,${FB_ALIGN[el.align]},0^FH_^FD${body}^FS\n`;
  if (el.strike) {
    const firstLine = text.split(/\r?\n/)[0];
    const width = Math.min(w, Math.round(firstLine.length * font * GLYPH_WIDTH_RATIO));
    const left = el.align === "left" ? x : el.align === "right" ? x + w - width : x + Math.round((w - width) / 2);
    const thickness = Math.max(1, Math.round(font / 12));
    out += `^FO${left},${y + Math.round(font * 0.45)}^GB${width},${thickness},${thickness}^FS\n`;
  }
  return out;
}

function barcodeZpl(el: Extract<LabelElement, { type: "barcode" }>, x: number, y: number, vars: LabelVariables, dpi: number): string {
  const value = el.source === "ean" ? vars.ean : vars.sku;
  const symbology = barcodeSymbology(value);
  if (!symbology) {return "";}
  const w = mmToDots(el.w, dpi);
  const modules = barcodeModules(symbology, value);
  const narrow = clamp(Math.floor(w / modules), 1, 10);
  const left = x + Math.max(0, Math.round((w - narrow * modules) / 2));
  const height = Math.max(1, mmToDots(el.h - (el.showText ? BARCODE_TEXT_MM : 0), dpi));
  const text = el.showText ? "Y" : "N";
  const head = `^BY${narrow},2^FO${left},${y}`;
  // ^BE/^B8 recebem o código sem o dígito verificador: a impressora o calcula.
  if (symbology === "ean13") {return `${head}^BEN,${height},${text},N^FD${value.slice(0, 12)}^FS\n`;}
  if (symbology === "ean8") {return `${head}^B8N,${height},${text},N^FD${value.slice(0, 7)}^FS\n`;}
  return `${head}^BCN,${height},${text},N,N,A^FH_^FD${escapeField(value)}^FS\n`;
}

function qrZpl(el: Extract<LabelElement, { type: "qrcode" }>, x: number, y: number, vars: LabelVariables, dpi: number): string {
  const text = interpolateLabelText(el.content, vars).trim();
  if (!text) {return "";}
  const side = Math.min(mmToDots(el.w, dpi), mmToDots(el.h, dpi));
  const magnification = clamp(Math.floor(side / qrModules(new TextEncoder().encode(text).length)), 1, 10);
  return `^FO${x},${y}^BQN,2,${magnification}^FH_^FDQA,${escapeField(text)}^FS\n`;
}

function elementZpl(el: LabelElement, x: number, y: number, vars: LabelVariables, dpi: number): string {
  if (el.type === "text") {return textZpl(el, x, y, vars, dpi);}
  if (el.type === "barcode") {return barcodeZpl(el, x, y, vars, dpi);}
  if (el.type === "qrcode") {return qrZpl(el, x, y, vars, dpi);}
  const w = mmToDots(el.w, dpi);
  const h = mmToDots(el.h, dpi);
  const border = el.type === "line" ? Math.max(1, Math.min(w, h)) : Math.max(1, mmToDots(el.borderWidth, dpi));
  return `^FO${x},${y}^GB${w},${h},${border}^FS\n`;
}

/** The whole group as one ZPL job: one label format per row of the roll. */
export function groupToZpl(group: PlanGroup<PrintableTemplate, LabelVariables>, { dpi, offset }: ZplOptions): string {
  const { template } = group;
  return group.pages
    .map((page) => {
      const fields = page
        .flatMap(({ slot, data }) =>
          template.elements.map((el) => {
            const x = Math.max(0, mmToDots(slot.x + el.x + offset.x, dpi));
            const y = Math.max(0, mmToDots(slot.y + el.y + offset.y, dpi));
            return elementZpl(el, x, y, data, dpi);
          }),
        )
        .join("");
      return `^XA\n^CI28\n^PW${mmToDots(template.pageWidthMm, dpi)}\n^LL${mmToDots(template.pageHeightMm, dpi)}\n^LH0,0\n${fields}^XZ\n`;
    })
    .join("");
}

export function zplFileName(templateName: string): string {
  const slug = templateName
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `etiquetas-${slug || "modelo"}.zpl`;
}
