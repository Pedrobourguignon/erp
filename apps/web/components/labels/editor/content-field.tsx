"use client";

import { LABEL_VARIABLES, findUnknownLabelVariable } from "@erp/validators";
import { Braces } from "lucide-react";
import React, { useRef } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface ContentFieldProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
}

/**
 * The text of a label element: fixed words plus `{{variáveis}}`. The menu
 * inserts a variable where the cursor is, so nobody has to remember the names.
 */
export function ContentField({ id, value, onChange }: ContentFieldProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const unknown = findUnknownLabelVariable(value);

  function insert(key: string) {
    const area = ref.current;
    const token = `{{${key}}}`;
    const start = area?.selectionStart ?? value.length;
    const end = area?.selectionEnd ?? value.length;
    onChange(value.slice(0, start) + token + value.slice(end));
    requestAnimationFrame(() => {
      area?.focus();
      area?.setSelectionRange(start + token.length, start + token.length);
    });
  }

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs text-muted-foreground">Conteúdo</label>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs">
              <Braces className="mr-1 h-3.5 w-3.5" /> Inserir dado
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="max-h-72 overflow-y-auto">
            {LABEL_VARIABLES.map((v) => (
              <DropdownMenuItem key={v.key} onSelect={() => insert(v.key)}>
                <span className="flex flex-col">
                  <span>{v.label}</span>
                  <span className="text-xs text-muted-foreground">{`{{${v.key}}}`} · ex.: {v.example}</span>
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <textarea
        id={id}
        ref={ref}
        rows={3}
        maxLength={500}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        aria-invalid={unknown !== null}
        aria-describedby={unknown ? `${id}-erro` : undefined}
      />
      {unknown ? <p id={`${id}-erro`} className="text-xs text-destructive">
          {`{{${unknown}}}`} não existe. Use “Inserir dado” para escolher.
        </p> : null}
    </div>
  );
}
