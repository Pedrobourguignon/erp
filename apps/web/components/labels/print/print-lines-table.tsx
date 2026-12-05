"use client";

import type { LabelItemResponse } from "@erp/shared-types";
import { Trash2 } from "lucide-react";
import React from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { LabelTemplate } from "@/hooks/use-labels";
import { AUTO_TEMPLATE } from "@/lib/label-print-lines";

const SOURCE = { category: "pela categoria", brand: "pela marca", default: "padrão" } as const;
export const MAX_QUANTITY_PER_LINE = 999;

export interface PrintLinesTableProps {
  items: LabelItemResponse[];
  templates: LabelTemplate[];
  quantities: Record<string, number>;
  overrides: Record<string, string>;
  batchTemplate: string;
  onQuantity: (key: string, quantity: number) => void;
  onOverride: (key: string, templateId: string | null) => void;
  onRemove: (item: LabelItemResponse) => void;
}

function autoLabel(item: LabelItemResponse, templates: LabelTemplate[], batchTemplate: string): string {
  if (batchTemplate !== AUTO_TEMPLATE) {
    return `Do lote: ${templates.find((t) => t.id === batchTemplate)?.name ?? "—"}`;
  }
  const name = templates.find((t) => t.id === item.templateId)?.name;
  return name && item.templateSource ? `${name} (${SOURCE[item.templateSource]})` : "Sem modelo — escolha um";
}

export function PrintLinesTable({ items, templates, quantities, overrides, batchTemplate, onQuantity, onOverride, onRemove }: PrintLinesTableProps) {
  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-medium">Produto</th>
            <th className="px-3 py-2 text-right font-medium">Estoque</th>
            <th className="px-3 py-2 font-medium">Etiquetas</th>
            <th className="px-3 py-2 font-medium">Modelo</th>
            <th className="w-10 px-3 py-2"><span className="sr-only">Remover</span></th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const missing = !overrides[item.key] && batchTemplate === AUTO_TEMPLATE && !item.templateId;
            const fullName = item.variantName ? `${item.name} — ${item.variantName}` : item.name;
            return (
              <tr key={item.key} className="border-t">
                <td className="px-3 py-2" title={fullName}>
                  <div className="max-w-[40ch] truncate font-medium">{fullName}</div>
                  <div className="max-w-[40ch] truncate text-xs text-muted-foreground">{item.sku}{item.ean ? ` · ${item.ean}` : " · sem EAN"}</div>
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{item.stock}</td>
                <td className="px-3 py-2">
                  <label htmlFor={`qtd-${item.key}`} className="sr-only">Etiquetas de {fullName}</label>
                  <Input
                    id={`qtd-${item.key}`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={MAX_QUANTITY_PER_LINE}
                    value={quantities[item.key] ?? 0}
                    onChange={(e) => onQuantity(item.key, Math.min(MAX_QUANTITY_PER_LINE, Math.max(0, Math.floor(Number(e.target.value) || 0))))}
                    className="h-8 w-20 tabular-nums"
                  />
                </td>
                <td className="px-3 py-2">
                  <Select value={overrides[item.key] ?? AUTO_TEMPLATE} onValueChange={(v) => onOverride(item.key, v === AUTO_TEMPLATE ? null : v)}>
                    <SelectTrigger aria-label={`Modelo de ${fullName}`} className={missing ? "h-8 w-56 border-destructive text-destructive" : "h-8 w-56"}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={AUTO_TEMPLATE}>{autoLabel(item, templates, batchTemplate)}</SelectItem>
                      {templates.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </td>
                <td className="px-3 py-2">
                  <Button type="button" variant="ghost" action="delete" size="icon" className="h-8 w-8" aria-label={`Remover ${fullName}`} onClick={() => onRemove(item)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
