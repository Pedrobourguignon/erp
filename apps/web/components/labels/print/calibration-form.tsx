"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import React from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Input } from "@/components/ui/input";
import { useInvalidSubmit } from "@/hooks/use-invalid-submit";
import type { CalibrationReading } from "@/lib/label-calibration";

export const CALIBRATION_FORM_ID = "calibrar-impressora";

const reading = z.preprocess(
  (v) => (typeof v === "string" && v.trim() !== "" ? Number(v.replace(",", ".")) : v === "" ? undefined : v),
  z.number({ invalid_type_error: "Informe um número" }).min(0, "O número não pode ser negativo").max(500, "Número alto demais").optional(),
);

function readingSchema(columns: number) {
  return z
    .object({ left: reading, pastEdge: z.boolean(), next: reading })
    .superRefine((v, ctx) => {
      if (!v.pastEdge && v.left === undefined) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["left"], message: "Informe o número que você lê na régua" });
      }
      if ((columns > 1 || v.pastEdge) && v.next === undefined) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["next"], message: "Informe o número que você lê na régua" });
      }
    });
}

type Values = { left?: number | string; pastEdge: boolean; next?: number | string };

export interface CalibrationFormProps {
  columns: number;
  onSubmit: (reading: CalibrationReading) => void;
  /** A number changed: whatever was concluded from the old ones no longer holds. */
  onEdit: () => void;
}

/** The questions about the printed ruler, in the order the user reads the paper. */
export function CalibrationForm({ columns, onSubmit, onEdit }: CalibrationFormProps) {
  const onInvalid = useInvalidSubmit();
  const { register, handleSubmit, watch, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(readingSchema(columns)),
    defaultValues: { left: "", pastEdge: false, next: "" },
  });
  const pastEdge = watch("pastEdge");
  const nextLabel = columns > 1 ? "Número na borda esquerda da etiqueta 2" : "Número na borda direita da etiqueta";

  return (
    <form
      id={CALIBRATION_FORM_ID}
      noValidate
      className="space-y-3"
      onChange={onEdit}
      onSubmit={handleSubmit((v) => onSubmit({
        left: v.pastEdge || v.left === undefined ? null : Number(v.left),
        next: (columns > 1 || v.pastEdge) && v.next !== undefined ? Number(v.next) : null,
      }), onInvalid)}
    >
      {pastEdge ? null : (
        <div className="space-y-1">
          <label htmlFor="calibrar-esquerda" className="text-sm font-medium">
            Número na borda esquerda da {columns > 1 ? "etiqueta 1" : "etiqueta"}
          </label>
          <Input id="calibrar-esquerda" inputMode="decimal" maxLength={6} placeholder="Ex.: 4" {...register("left")} />
          {errors.left ? <p className="text-sm text-destructive">{errors.left.message}</p> : null}
        </div>
      )}
      <label htmlFor="calibrar-sem-numero" className="flex items-center gap-2 text-sm">
        <input id="calibrar-sem-numero" type="checkbox" className="h-4 w-4" {...register("pastEdge")} />
        Não há número nessa borda: o zero da régua saiu para dentro da etiqueta
      </label>
      {columns > 1 || pastEdge ? (
        <div className="space-y-1">
          <label htmlFor="calibrar-seguinte" className="text-sm font-medium">{nextLabel}</label>
          <Input id="calibrar-seguinte" inputMode="decimal" maxLength={6} placeholder="Ex.: 54" {...register("next")} />
          {errors.next ? <p className="text-sm text-destructive">{errors.next.message}</p> : null}
        </div>
      ) : null}
    </form>
  );
}
