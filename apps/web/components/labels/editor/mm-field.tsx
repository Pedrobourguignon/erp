"use client";

import React, { useEffect, useState } from "react";

import { Input } from "@/components/ui/input";

export interface MmFieldProps {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  step?: number;
  min?: number;
  max?: number;
  suffix?: string;
}

/**
 * A number typed in millimetres (or points). Keeps what the user is typing —
 * "1," or "" mid-edit — and only reports a valid number; the reducer clamps it
 * to the label, so an out-of-range value snaps back on blur.
 */
export function MmField({ id, label, value, onChange, step = 0.5, min = 0, max = 500, suffix = "mm" }: MmFieldProps) {
  const [text, setText] = useState(String(value));

  useEffect(() => {
    setText(String(value));
  }, [value]);

  return (
    <div className="min-w-0 space-y-1">
      <label htmlFor={id} className="text-xs text-muted-foreground">{label}</label>
      <div className="relative">
        <Input
          id={id}
          inputMode="decimal"
          type="number"
          step={step}
          min={min}
          max={max}
          value={text}
          className="h-8 pr-8 text-sm"
          onChange={(e) => {
            setText(e.target.value);
            const parsed = Number.parseFloat(e.target.value.replace(",", "."));
            if (Number.isFinite(parsed)) {onChange(parsed);}
          }}
          onBlur={() => setText(String(value))}
        />
        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{suffix}</span>
      </div>
    </div>
  );
}
