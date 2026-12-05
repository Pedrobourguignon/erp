"use client";

import React from "react";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { useRemoveFromLabelQueue } from "@/hooks/use-label-queue";
import { getMutationErrorMessage } from "@/lib/mutation-error";
import { pluralize } from "@/lib/utils";

export interface QueueDoneDialogProps {
  open: boolean;
  /** The queue lines that were in the printed batch. */
  keys: string[];
  onOpenChange: (open: boolean) => void;
}

/**
 * After printing a batch that came from the queue. The browser cannot tell
 * whether the labels really came out, so the user confirms before the queue
 * forgets them.
 */
export function QueueDoneDialog({ open, keys, onOpenChange }: QueueDoneDialogProps) {
  const { addToast } = useToast();
  const remove = useRemoveFromLabelQueue();

  async function confirm() {
    try {
      const { removed } = await remove.mutateAsync(keys);
      addToast(`${pluralize(removed, "item saiu", "itens saíram")} da fila.`, "success");
      onOpenChange(false);
    } catch (err) {
      addToast(getMutationErrorMessage(err, "Erro ao tirar os itens da fila."), "error");
    }
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="As etiquetas saíram certas?"
      message={`Se sim, os ${pluralize(keys.length, "item", "itens")} da fila que estavam neste lote saem dela. Se a impressão falhou, mantenha-os na fila e imprima de novo.`}
      confirmLabel="Tirar da fila"
      cancelLabel="Manter na fila"
      loading={remove.isPending}
      onConfirm={confirm}
    />
  );
}
