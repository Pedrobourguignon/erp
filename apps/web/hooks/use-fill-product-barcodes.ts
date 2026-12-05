"use client";

import { useToast } from "@/components/ui/toast";
import { getMutationErrorMessage } from "@/lib/mutation-error";
import { pluralize } from "@/lib/utils";

import { useFillBarcodes } from "./use-internal-barcodes";

/** "Gerar código de barras" on the picked products, with the toasts. */
export function useFillProductBarcodes() {
  const fillBarcodes = useFillBarcodes();
  const { addToast } = useToast();

  async function fill(productIds: string[]) {
    try {
      const { generated, alreadyHad } = await fillBarcodes.mutateAsync(productIds);
      if (generated === 0) {
        addToast("Todos os produtos escolhidos já têm código de barras.", "info");
        return;
      }
      const kept = alreadyHad > 0 ? ` ${pluralize(alreadyHad, "já tinha código e ficou", "já tinham código e ficaram")} como estava${alreadyHad === 1 ? "" : "m"}.` : "";
      addToast(`${pluralize(generated, "código de barras gerado", "códigos de barras gerados")}.${kept}`, "success");
    } catch (err) {
      addToast(getMutationErrorMessage(err, "Erro ao gerar os códigos de barras."), "error");
    }
  }

  return { fill, isPending: fillBarcodes.isPending };
}
