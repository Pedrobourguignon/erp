import {
  interpolateLabelText,
  type LabelElement,
  type LabelVariables,
} from "@erp/validators";
import React, { memo } from "react";

import { barcodeImage, qrCodeImage } from "@/lib/label-barcode";
import { isEmptyLabelText, LABEL_LINE_HEIGHT, labelTextLines } from "@/lib/label-text";
import { cn } from "@/lib/utils";

/*
 * Geometry is inline style on purpose: every position and size is a number of
 * millimetres chosen by the user, and Tailwind cannot generate classes for
 * values that only exist at runtime. Everything else stays in classes.
 */

export interface LabelViewProps {
  widthMm: number;
  heightMm: number;
  elements: LabelElement[];
  variables: LabelVariables;
  className?: string;
}

const ALIGN = { left: "text-left", center: "text-center", right: "text-right" } as const;

function box(el: LabelElement): React.CSSProperties {
  return { left: `${el.x}mm`, top: `${el.y}mm`, width: `${el.w}mm`, height: `${el.h}mm` };
}

function ElementView({ el, variables }: { el: LabelElement; variables: LabelVariables }) {
  if (el.type === "text") {
    const text = interpolateLabelText(el.content, variables);
    if (isEmptyLabelText(el.content, variables)) {return null;}
    // Height comes from the clamped lines: a fixed one would show part of the line after the "…".
    return (
      <div
        data-element-id={el.id}
        className={cn(
          "absolute overflow-hidden whitespace-pre-wrap wrap-break-word text-black",
          ALIGN[el.align],
          el.bold && "font-bold",
          el.italic && "italic",
          el.strike && "line-through",
        )}
        style={{ ...box(el), height: "auto", maxHeight: `${el.h}mm`, fontSize: `${el.fontSize}pt`, display: "-webkit-box", lineHeight: LABEL_LINE_HEIGHT, WebkitLineClamp: labelTextLines(el.h, el.fontSize), WebkitBoxOrient: "vertical" }}
      >
        {text}
      </div>
    );
  }
  if (el.type === "barcode") {
    const code = el.source === "ean" ? variables.ean : variables.sku;
    const src = barcodeImage(code, el.showText);
    if (!src) {return null;}
    // eslint-disable-next-line @next/next/no-img-element -- SVG data URI gerado no navegador; next/image não otimiza isso.
    return <img data-element-id={el.id} src={src} alt={`Código de barras ${code}`} className="absolute object-fill" style={box(el)} />;
  }
  if (el.type === "qrcode") {
    const text = interpolateLabelText(el.content, variables);
    const src = qrCodeImage(text);
    if (!src) {return null;}
    // eslint-disable-next-line @next/next/no-img-element -- idem.
    return <img data-element-id={el.id} src={src} alt={`QR code ${text}`} className="absolute object-contain" style={box(el)} />;
  }
  if (el.type === "line") {
    // O navegador descarta cor de fundo no papel por padrão; sem o `exact` a linha some.
    return <div data-element-id={el.id} className="absolute bg-black [-webkit-print-color-adjust:exact] [print-color-adjust:exact]" style={box(el)} />;
  }
  return (
    <div
      data-element-id={el.id}
      className="absolute border-solid border-black"
      style={{ ...box(el), borderWidth: `${el.borderWidth}mm` }}
    />
  );
}

/** One label, drawn in real millimetres. Black on white: thermal printers have no greys. */
export const LabelView = memo(function LabelView({ widthMm, heightMm, elements, variables, className }: LabelViewProps) {
  return (
    <div
      className={cn("relative overflow-hidden bg-white text-black", className)}
      style={{ width: `${widthMm}mm`, height: `${heightMm}mm` }}
    >
      {elements.map((el) => (
        <ElementView key={el.id} el={el} variables={variables} />
      ))}
    </div>
  );
});
