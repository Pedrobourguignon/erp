"use client";

import type { LabelItemResponse } from "@erp/shared-types";
import type { LabelContext } from "@erp/validators";
import React, { useEffect, useState } from "react";

import { SearchableSelectBase } from "@/components/forms/searchable-select";
import { useLabelItems } from "@/hooks/use-labels";
import { searchProducts } from "@/lib/entity-search";

export interface PreviewProduct {
  item: LabelItemResponse;
  context: LabelContext;
}

export interface PreviewProductPickerProps {
  /** The product chosen, or null for the sample data. */
  onProduct: (product: PreviewProduct | null) => void;
}

/**
 * Previews the label with a real product — a long name or a missing EAN shows
 * up here, not on the first sheet printed. Without a choice, sample data.
 */
export function PreviewProductPicker({ onProduct }: PreviewProductPickerProps) {
  const [productId, setProductId] = useState("");
  const { data, isError } = useLabelItems(productId ? { productIds: [productId] } : null);

  useEffect(() => {
    const item = data?.items[0];
    onProduct(item && data ? { item, context: data } : null);
  }, [data, onProduct]);

  return (
    <div className="w-full max-w-sm space-y-1">
      <SearchableSelectBase
        label="Ver com o produto"
        value={productId}
        onChange={setProductId}
        loadOptions={searchProducts}
        placeholder="Dados de exemplo"
        emptyMessage="Nenhum produto encontrado"
      />
      {isError ? <p className="text-xs text-destructive">Não foi possível carregar esse produto.</p> : null}
    </div>
  );
}
