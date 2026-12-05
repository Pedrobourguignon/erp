"use client";

import React from "react";

import { Input } from "@/components/ui/input";

export interface InstallmentsPanelProps {
  installments: number;
  minInstallmentCents: number;
  onChange: (patch: { installments?: number; minInstallmentCents?: number }) => void;
}

const MAX_INSTALLMENTS = 24;

/** Typed like a cash register: each digit enters from the right, in cents. */
function centsFromInput(raw: string): number {
  const digits = raw.replace(/\D/g, "").slice(0, 9);
  return digits ? Number.parseInt(digits, 10) : 0;
}

function formatCents(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** How `{{parcelado}}` splits the price on the labels of this template. */
export function InstallmentsPanel({ installments, minInstallmentCents, onChange }: InstallmentsPanelProps) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <label htmlFor="parcelas-max" className="text-xs text-muted-foreground">Parcelar em até</label>
          <div className="relative">
            <Input
              id="parcelas-max"
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_INSTALLMENTS}
              value={installments}
              onChange={(e) => {
                const value = Math.trunc(Number(e.target.value));
                if (Number.isFinite(value)) {onChange({ installments: Math.min(MAX_INSTALLMENTS, Math.max(1, value)) });}
              }}
              className="pr-8"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">x</span>
          </div>
        </div>
        <div className="space-y-1">
          <label htmlFor="parcela-minima" className="text-xs text-muted-foreground">Parcela mínima</label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">R$</span>
            <Input
              id="parcela-minima"
              inputMode="numeric"
              maxLength={13}
              value={formatCents(minInstallmentCents)}
              onChange={(e) => onChange({ minInstallmentCents: centsFromInput(e.target.value) })}
              className="pl-9"
            />
          </div>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Use o botão “Parcelado” ou {"{{parcelado}}"} num texto. Com parcela mínima, um produto barato sai em menos vezes;
        se não der 2 parcelas, o texto não aparece. Em 1x, nenhum produto mostra parcelado.
      </p>
    </div>
  );
}
