"use client";

import React from "react";

import { cn } from "@/lib/utils";

export interface StartPositionPickerProps {
  columns: number;
  rows: number;
  value: number;
  onChange: (position: number) => void;
}

/**
 * The sheet in miniature: click the first free label of a sheet that was
 * already used. Positions before it stay blank — no label wasted.
 */
export function StartPositionPicker({ columns, rows, value, onChange }: StartPositionPickerProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Primeira etiqueta livre da folha"
      className="inline-grid gap-0.5 rounded border bg-white p-1"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: columns * rows }, (_, i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={value === i}
          aria-label={`Linha ${Math.floor(i / columns) + 1}, coluna ${(i % columns) + 1}`}
          onClick={() => onChange(i)}
          className={cn(
            "h-3 w-4 rounded-[2px] border focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
            i < value && "border-dashed border-slate-300 bg-slate-100",
            i === value && "border-primary bg-primary",
            i > value && "border-slate-300 bg-primary/20",
          )}
        />
      ))}
    </div>
  );
}
