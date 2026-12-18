"use client";

import type { LabelSuggestionLine } from "@erp/shared-types";
import { History, ListOrdered, Loader2 } from "lucide-react";
import React, { useMemo, useState } from "react";

import { EntityFilterSelect } from "@/components/forms/entity-filter-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useWarehouses } from "@/hooks/use-inventory";
import { useLabelQueue, useLabelSuggestions, type LabelSuggestionsParams } from "@/hooks/use-label-queue";
import { toEntityOptions } from "@/lib/category-options";
import { getMutationErrorMessage } from "@/lib/mutation-error";
import { cn, formatDate, pluralize, todayDateKey } from "@/lib/utils";

export interface PrintSourcesProps {
  /** The warehouse picked in the batch: entries count only what arrived there. */
  warehouseId: string;
  /** Same warehouse as the stock column of the batch: what arrived there is what is on its shelf. */
  onWarehouse: (warehouseId: string) => void;
  onLines: (lines: LabelSuggestionLine[], options?: { fromQueue?: boolean }) => void;
}

const SOURCES = [
  { value: "entries", label: "Entrada no estoque", hint: "Uma etiqueta por unidade que entrou (compra, ajuste, transferência para o depósito escolhido).", empty: "Nada entrou no estoque desde" },
  { value: "price-changes", label: "Preço alterado", hint: "Os produtos cujo preço de venda ou promocional mudou: troque a etiqueta da gôndola.", empty: "Nenhum preço mudou desde" },
] as const;

/** The queue someone filled from another screen, printed in one go. */
function QueueSource({ onLines }: Pick<PrintSourcesProps, "onLines">) {
  const queue = useLabelQueue();
  if (queue.error) {
    return <p className="text-sm text-destructive">{getMutationErrorMessage(queue.error, "Não foi possível carregar a fila de impressão.")}</p>;
  }
  const entries = queue.data ?? [];
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className="text-sm font-medium">Fila de impressão</p>
      {entries.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          {queue.isLoading ? "Carregando…" : "A fila está vazia. Na lista de produtos, use “Pôr na fila de etiquetas”."}
        </p>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="self-start"
          onClick={() => onLines(entries.map(({ key, productId, variantId, quantity }) => ({ key, productId, variantId, quantity })), { fromQueue: true })}
        >
          <ListOrdered className="mr-2 h-4 w-4" />Imprimir a fila ({pluralize(entries.length, "item", "itens")})
        </Button>
      )}
    </div>
  );
}

/** Batches the store does not pick by hand: what came in, what changed price, what was queued. */
export function PrintSources({ warehouseId, onWarehouse, onLines }: PrintSourcesProps) {
  const { addToast } = useToast();
  const today = todayDateKey();
  const [source, setSource] = useState<LabelSuggestionsParams["source"]>("entries");
  const [from, setFrom] = useState(today);
  const suggestions = useLabelSuggestions();
  const warehouses = useWarehouses();
  const warehouseOptions = useMemo(() => toEntityOptions(warehouses.data?.data), [warehouses.data]);
  const current = SOURCES.find((s) => s.value === source) ?? SOURCES[0];
  const dateError = !from ? "Informe a data." : from > today ? "A data não pode ser depois de hoje." : null;

  async function bring() {
    try {
      const params: LabelSuggestionsParams = { source, from, ...(source === "entries" && warehouseId ? { warehouseId } : {}) };
      const lines = await suggestions.mutateAsync(params);
      if (lines.length === 0) {
        addToast(`${current.empty} ${formatDate(from)}.`, "info");
        return;
      }
      onLines(lines);
      const products = new Set(lines.map((l) => l.productId)).size;
      addToast(`${pluralize(products, "produto adicionado", "produtos adicionados")}.`, "success");
    } catch (err) {
      addToast(getMutationErrorMessage(err, "Erro ao buscar os produtos."), "error");
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-2">
        <p className="text-sm font-medium">Trazer de</p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Origem">
          {SOURCES.map((s) => (
            <button
              key={s.value}
              type="button"
              role="radio"
              aria-checked={source === s.value}
              onClick={() => setSource(s.value)}
              className={cn(
                "rounded-md border px-3 py-1.5 text-sm transition-colors hover:bg-muted/60 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                source === s.value && "border-primary bg-primary/5 font-medium ring-1 ring-primary",
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <label htmlFor="etiqueta-desde" className="text-xs text-muted-foreground">Desde</label>
            <Input id="etiqueta-desde" type="date" max={today} value={from} onChange={(e) => setFrom(e.target.value)} className="w-44" />
          </div>
          {source === "entries" ? (
            <div className="w-56 min-w-0">
              <EntityFilterSelect id="etiqueta-entrada-deposito" label="Depósito" value={warehouseId} onChange={onWarehouse}
                options={warehouseOptions} isLoading={warehouses.isLoading} error={warehouses.error} allLabel="Todos os depósitos" />
            </div>
          ) : null}
          <Button type="button" variant="outline" onClick={bring} disabled={dateError !== null || suggestions.isPending}>
            {suggestions.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <History className="mr-2 h-4 w-4" />}
            Trazer
          </Button>
        </div>
        {dateError ? <p className="text-sm text-destructive">{dateError}</p> : null}
        <p className="text-xs text-muted-foreground">{current.hint}</p>
      </div>
      <QueueSource onLines={onLines} />
    </div>
  );
}
