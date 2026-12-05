"use client";

import React, { useMemo, useState } from "react";

import { EntityFilterSelect } from "@/components/forms/entity-filter-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useWarehouses } from "@/hooks/use-inventory";
import type { LabelTemplate } from "@/hooks/use-labels";
import { toEntityOptions } from "@/lib/category-options";
import { AUTO_TEMPLATE } from "@/lib/label-print-lines";

import { MAX_QUANTITY_PER_LINE } from "./print-lines-table";

export interface PrintBulkBarProps {
  templates: LabelTemplate[];
  batchTemplate: string;
  onBatchTemplate: (templateId: string) => void;
  warehouseId: string;
  onWarehouse: (warehouseId: string) => void;
  onSameQuantity: (quantity: number) => void;
  onStockQuantity: () => void;
}

/** What applies to every line at once: the quantity, the stock of a warehouse, and the template. */
export function PrintBulkBar(props: PrintBulkBarProps) {
  const { templates, batchTemplate, onBatchTemplate, warehouseId, onWarehouse, onSameQuantity, onStockQuantity } = props;
  const [quantity, setQuantity] = useState(1);
  const warehouses = useWarehouses();
  const warehouseOptions = useMemo(() => toEntityOptions(warehouses.data?.data), [warehouses.data]);

  return (
    <div className="grid gap-4 rounded-md border bg-muted/30 p-3 md:grid-cols-3">
      <div className="space-y-1">
        <label htmlFor="qtd-todos" className="text-sm font-medium">Mesma quantidade para todos</label>
        <div className="flex gap-2">
          <Input id="qtd-todos" type="number" inputMode="numeric" min={1} max={MAX_QUANTITY_PER_LINE} value={quantity}
            onChange={(e) => setQuantity(Math.min(MAX_QUANTITY_PER_LINE, Math.max(0, Math.floor(Number(e.target.value) || 0))))} className="w-20" />
          <Button type="button" variant="outline" onClick={() => onSameQuantity(quantity)}>Aplicar</Button>
        </div>
      </div>
      <div className="space-y-1">
        <EntityFilterSelect id="etiqueta-deposito" label="Estoque do depósito" value={warehouseId} onChange={onWarehouse}
          options={warehouseOptions} isLoading={warehouses.isLoading} error={warehouses.error} allLabel="Todos os depósitos" />
        <Button type="button" variant="outline" className="w-full" onClick={onStockQuantity}>Uma etiqueta por unidade em estoque</Button>
      </div>
      <div className="space-y-1">
        <label htmlFor="modelo-lote" className="text-sm font-medium">Modelo</label>
        <Select value={batchTemplate} onValueChange={onBatchTemplate}>
          <SelectTrigger id="modelo-lote"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={AUTO_TEMPLATE}>Automático (categoria, marca ou padrão)</SelectItem>
            {templates.map((t) => <SelectItem key={t.id} value={t.id}>Todos em: {t.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">Uma linha pode ter outro modelo, escolhido na tabela.</p>
      </div>
    </div>
  );
}
