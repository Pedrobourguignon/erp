"use client";

import { Loader2, ListPlus } from "lucide-react";
import React, { useMemo, useState } from "react";

import { EntityFilterSelect } from "@/components/forms/entity-filter-select";
import { SearchableSelectBase } from "@/components/forms/searchable-select";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useProductsForLabels } from "@/hooks/use-labels";
import { useBrands, useCategories } from "@/hooks/use-products";
import { toCategoryOptions, toEntityOptions } from "@/lib/category-options";
import { searchProducts } from "@/lib/entity-search";
import { getMutationErrorMessage } from "@/lib/mutation-error";
import { pluralize } from "@/lib/utils";

export interface PrintAddProductsProps {
  onAdd: (productIds: string[]) => void;
}

/**
 * Two ways in: pick products one by one (the scanner works here too — Enter
 * takes the first match), or bring every product of a category or brand.
 */
export function PrintAddProducts({ onAdd }: PrintAddProductsProps) {
  const { addToast } = useToast();
  const [categoryId, setCategoryId] = useState("");
  const [brandId, setBrandId] = useState("");
  const categories = useCategories();
  const brands = useBrands();
  const fromFilter = useProductsForLabels();
  const categoryOptions = useMemo(() => toCategoryOptions(categories.data?.data), [categories.data]);
  const brandOptions = useMemo(() => toEntityOptions(brands.data?.data), [brands.data]);

  async function addFiltered() {
    try {
      const ids = await fromFilter.mutateAsync({ categoryId: categoryId || undefined, brandId: brandId || undefined, status: "ACTIVE" });
      if (ids.length === 0) {
        addToast("Nenhum produto ativo nesse filtro.", "info");
        return;
      }
      onAdd(ids);
      addToast(`${pluralize(ids.length, "produto adicionado", "produtos adicionados")}.`, "success");
    } catch (err) {
      addToast(getMutationErrorMessage(err, "Erro ao buscar os produtos do filtro."), "error");
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="min-w-0 space-y-1">
        <SearchableSelectBase
          label="Adicionar produto"
          value=""
          onChange={(id) => id && onAdd([id])}
          loadOptions={searchProducts}
          placeholder="Busque pelo nome, SKU ou bipe o código"
          emptyMessage="Nenhum produto encontrado"
          selectFirstOnEnter
          keepOpenOnSelect
        />
        <p className="text-xs text-muted-foreground">Produtos com variação entram com uma linha por variação.</p>
      </div>
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-medium">Adicionar todos de uma categoria ou marca</p>
        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <EntityFilterSelect id="etiqueta-categoria" label="Categoria" value={categoryId} onChange={setCategoryId} options={categoryOptions} isLoading={categories.isLoading} error={categories.error} allLabel="Qualquer categoria" />
          </div>
          <div className="min-w-0 flex-1">
            <EntityFilterSelect id="etiqueta-marca" label="Marca" value={brandId} onChange={setBrandId} options={brandOptions} isLoading={brands.isLoading} error={brands.error} allLabel="Qualquer marca" />
          </div>
          <Button type="button" variant="outline" onClick={addFiltered} disabled={(!categoryId && !brandId) || fromFilter.isPending} className="shrink-0">
            {fromFilter.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ListPlus className="mr-2 h-4 w-4" />}
            Adicionar todos
          </Button>
        </div>
      </div>
    </div>
  );
}
