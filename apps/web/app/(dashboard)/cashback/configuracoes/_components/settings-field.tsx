import React from "react";
import type { UseFormRegisterReturn } from "react-hook-form";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Campo numérico em texto: aceita vírgula e mostra o erro logo abaixo. */
export function SettingsField({
  id,
  label,
  hint,
  suffix,
  error,
  disabled,
  integer = false,
  registration,
}: {
  id: string;
  label: string;
  hint?: string;
  suffix: string;
  error?: string;
  disabled: boolean;
  integer?: boolean;
  registration: UseFormRegisterReturn;
}) {
  return (
    <div className="min-w-0 space-y-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <Input
          id={id}
          type="text"
          inputMode={integer ? "numeric" : "decimal"}
          maxLength={12}
          disabled={disabled}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn("pr-14", error && "border-destructive focus-visible:ring-destructive")}
          {...registration}
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
          {suffix}
        </span>
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
