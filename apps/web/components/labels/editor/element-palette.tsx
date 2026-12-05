"use client";

import type { LabelElement, LabelElementType } from "@erp/validators";
import { Barcode, BadgeDollarSign, CreditCard, Minus, QrCode, Square, Type } from "lucide-react";
import React from "react";

import { Button } from "@/components/ui/button";
import type { EditorAction } from "@/lib/label-editor-state";

interface PaletteItem {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  elementType: LabelElementType;
  patch?: Partial<LabelElement>;
}

const ITEMS: PaletteItem[] = [
  { label: "Texto", icon: Type, elementType: "text" },
  { label: "Preço", icon: BadgeDollarSign, elementType: "text", patch: { content: "{{preco}}", fontSize: 14, bold: true, h: 7 } },
  { label: "Preço “de”", icon: BadgeDollarSign, elementType: "text", patch: { content: "De {{precoDe}}", fontSize: 7, strike: true, h: 4 } },
  { label: "Parcelado", icon: CreditCard, elementType: "text", patch: { content: "ou {{parcelado}}", fontSize: 8, h: 4 } },
  { label: "Código de barras", icon: Barcode, elementType: "barcode" },
  { label: "QR code", icon: QrCode, elementType: "qrcode" },
  { label: "Linha", icon: Minus, elementType: "line" },
  { label: "Caixa", icon: Square, elementType: "box" },
];

export interface ElementPaletteProps {
  dispatch: (action: EditorAction) => void;
}

/** What can go on a label. Each click adds the element and selects it. */
export function ElementPalette({ dispatch }: ElementPaletteProps) {
  return (
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
      {ITEMS.map((item) => (
        <Button
          key={item.label}
          type="button"
          variant="outline"
          className="justify-start"
          onClick={() => dispatch({ type: "add", elementType: item.elementType, patch: item.patch })}
        >
          <item.icon className="mr-2 h-4 w-4 shrink-0" />
          <span className="truncate">{item.label}</span>
        </Button>
      ))}
    </div>
  );
}
