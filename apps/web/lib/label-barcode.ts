import { barcodeSymbology } from "@erp/validators";
import { toSVG } from "bwip-js/generic";

const PREFIX = "data:image/svg+xml;charset=utf-8,";

/** A batch repeats the same code once per label; draw it once. */
const cache = new Map<string, string | null>();
const CACHE_LIMIT = 2000;

function cached(key: string, draw: () => string | null): string | null {
  if (cache.has(key)) {return cache.get(key) ?? null;}
  const value = draw();
  if (cache.size >= CACHE_LIMIT) {cache.delete(cache.keys().next().value as string);}
  cache.set(key, value);
  return value;
}

function toDataUri(svg: string): string {
  return PREFIX + encodeURIComponent(svg);
}

/**
 * The barcode of a label as an SVG data URI, or null when there is nothing to
 * draw — an empty code, or one the symbology rejects. One bad SKU must not
 * stop a batch of five hundred labels: that label prints without the bars.
 */
export function barcodeImage(value: string | null | undefined, showText: boolean): string | null {
  const symbology = barcodeSymbology(value);
  if (!value || !symbology) {return null;}
  return cached(`bar|${showText}|${value}`, () => drawBarcode(value, symbology, showText));
}

function drawBarcode(value: string, symbology: string, showText: boolean): string | null {
  try {
    return toDataUri(
      toSVG({
        bcid: symbology,
        text: value,
        includetext: showText,
        // EAN has a standard digit layout (first digit outside, two groups of
        // six between the guards); centring it ran the middle guard bars
        // across the number. Only Code 128 is centred.
        ...(symbology === "code128" ? { textxalign: "center" } : {}),
        scale: 2,
        height: 10,
      }),
    );
  } catch {
    return null;
  }
}

/** A QR code as an SVG data URI. UTF-8, so accents and URLs survive. */
export function qrCodeImage(text: string): string | null {
  if (!text) {return null;}
  return cached(`qr|${text}`, () => {
    try {
      return toDataUri(toSVG({ bcid: "qrcode", text, eclevel: "M" } as Parameters<typeof toSVG>[0]));
    } catch {
      return null;
    }
  });
}
