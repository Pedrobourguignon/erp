"use client";

import { useToast } from "@/components/ui/toast";
import { getMutationErrorMessage } from "@/lib/mutation-error";
import { pluralize } from "@/lib/utils";

import { useAddToLabelQueue } from "./use-label-queue";

/** "Pôr na fila de etiquetas" from any screen: one label of each product, with the toasts. */
export function useQueueProducts() {
  const add = useAddToLabelQueue();
  const { addToast } = useToast();

  async function queue(productIds: string[]) {
    try {
      await add.mutateAsync(productIds.map((productId) => ({ productId, quantity: 1 })));
      addToast(`${pluralize(productIds.length, "produto foi", "produtos foram")} para a fila de etiquetas.`, "success");
    } catch (err) {
      addToast(getMutationErrorMessage(err, "Erro ao pôr na fila de etiquetas."), "error");
    }
  }

  return { queue, isPending: add.isPending };
}
