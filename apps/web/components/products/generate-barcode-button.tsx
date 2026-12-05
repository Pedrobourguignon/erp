"use client";

import { isInternalBarcode } from "@erp/validators";
import { Loader2, ScanBarcode } from "lucide-react";
import React from "react";

import { Can } from "@/components/auth/can";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { Tooltip } from "@/components/ui/tooltip";
import { useNextBarcode } from "@/hooks/use-internal-barcodes";
import { getMutationErrorMessage } from "@/lib/mutation-error";

export interface GenerateBarcodeButtonProps {
  /** What the field holds now: a code there is never replaced by a click. */
  current?: string | null;
  onCode: (code: string) => void;
}

/** Next to the EAN field: for a product that came without a factory code. */
export function GenerateBarcodeButton({ current, onCode }: GenerateBarcodeButtonProps) {
  const { addToast } = useToast();
  const next = useNextBarcode();
  const hasCode = Boolean(current?.trim());

  async function generate() {
    try {
      onCode(await next.mutateAsync());
    } catch (err) {
      addToast(getMutationErrorMessage(err, "Erro ao gerar o código de barras."), "error");
    }
  }

  return (
    <Can permission="products:update" mode="disable">
      <Tooltip content={hasCode ? "Este produto já tem código. Para trocar, apague o campo e gere outro." : "Gerar código interno da loja (sem código de fábrica)"}>
        {/* The span keeps the tooltip alive on a disabled button. */}
        <span className="shrink-0" tabIndex={hasCode ? 0 : undefined}>
          <Button type="button" variant="outline" onClick={generate} disabled={hasCode || next.isPending} aria-label="Gerar código de barras">
            {next.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ScanBarcode className="mr-2 h-4 w-4" />}
            Gerar
          </Button>
        </span>
      </Tooltip>
    </Can>
  );
}

export interface InternalBarcodeHintProps {
  value: string | null | undefined;
}

/** What an in-store code is good for — and what it is not. */
export function InternalBarcodeHint({ value }: InternalBarcodeHintProps) {
  if (!isInternalBarcode(value)) {return null;}
  return (
    <p className="text-xs text-muted-foreground">
      Código interno da loja: vale no leitor do balcão e na etiqueta. Na nota fiscal o produto sai como “SEM GTIN”.
    </p>
  );
}
