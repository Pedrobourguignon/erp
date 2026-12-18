"use client";

import React, { useEffect, useId, useState } from "react";
import { useController, type Control, type FieldValues, type Path } from "react-hook-form";

import { MoneyInput } from "@/components/forms/money-input";
import { discountFromPercent, parsePercent, percentFromDiscount } from "@/lib/discount";
import { cn, formatCurrency } from "@/lib/utils";

type DiscountMode = "amount" | "percent";

interface DiscountInputProps<TFieldValues extends FieldValues> {
  name: Path<TFieldValues>;
  control: Control<TFieldValues>;
  /** Valor sobre o qual o percentual incide (linha ou subtotal). */
  base: number;
  label?: string;
  id?: string;
}

function formatPercent(value: number): string {
  return `${value.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
}

/**
 * Desconto em R$ ou em %. O formulário sempre guarda **reais** — é o que a API
 * recebe —; o percentual é só a forma de digitar e é convertido na hora,
 * inclusive quando a base muda (quantidade, preço, itens).
 */
export function DiscountInput<TFieldValues extends FieldValues>({
  name,
  control,
  base,
  label,
  id,
}: DiscountInputProps<TFieldValues>) {
  const { field } = useController({ name, control });
  const [mode, setMode] = useState<DiscountMode>("amount");
  const [percentText, setPercentText] = useState("");
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const { value, onChange } = field;
  const amount = Number(value) || 0;

  useEffect(() => {
    if (mode !== "percent") {return;}
    const next = discountFromPercent(base, parsePercent(percentText));
    if (next !== amount) {onChange(next);}
  }, [mode, base, percentText, amount, onChange]);

  const switchMode = (next: DiscountMode) => {
    if (next === mode) {return;}
    if (next === "percent") {
      const pct = percentFromDiscount(base, amount);
      setPercentText(pct ? String(pct).replace(".", ",") : "");
    }
    setMode(next);
  };

  const toggleClass = (active: boolean) =>
    cn(
      "px-2 py-0.5 text-xs font-medium rounded",
      active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
    );

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        {label ? (
          <label htmlFor={inputId} className="text-sm font-medium leading-none">
            {label}
          </label>
        ) : null}
        <div className="flex gap-0.5 rounded-md border p-0.5">
          <button
            type="button"
            aria-label="Desconto em reais"
            aria-pressed={mode === "amount"}
            className={toggleClass(mode === "amount")}
            onClick={() => switchMode("amount")}
          >
            R$
          </button>
          <button
            type="button"
            aria-label="Desconto em percentual"
            aria-pressed={mode === "percent"}
            className={toggleClass(mode === "percent")}
            onClick={() => switchMode("percent")}
          >
            %
          </button>
        </div>
      </div>
      {mode === "amount" ? (
        <MoneyInput name={name} control={control} id={inputId} />
      ) : (
        <div className="relative">
          <input
            id={inputId}
            type="text"
            inputMode="decimal"
            maxLength={6}
            value={percentText}
            onChange={(e) => {
              const typed = e.target.value.replace(/[^\d,.]/g, "");
              setPercentText(typed && parsePercent(typed) >= 100 ? "100" : typed);
            }}
            placeholder="0"
            className="flex h-10 w-full rounded-md border border-input bg-background pl-3 pr-8 py-2 text-sm text-right ring-offset-background placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
        </div>
      )}
      {amount > 0 ? (
        <p className="text-right text-[11px] text-muted-foreground">
          {mode === "amount" ? `= ${formatPercent(percentFromDiscount(base, amount))}` : `= ${formatCurrency(amount)}`}
        </p>
      ) : null}
    </div>
  );
}
