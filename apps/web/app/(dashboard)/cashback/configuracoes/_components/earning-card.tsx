import React from "react";
import type { UseFormReturn } from "react-hook-form";

import { MoneyInput } from "@/components/forms/money-input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { CashbackSettingsValues } from "@/lib/cashback";

import { SettingsField } from "./settings-field";

/** Como o cliente ganha: liga/desliga, porcentagem, prazos e compra mínima. */
export function EarningCard({
  form,
  disabled,
}: {
  form: UseFormReturn<CashbackSettingsValues>;
  disabled: boolean;
}) {
  const { register, control, formState: { errors } } = form;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Como o cliente ganha</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-start gap-2">
          <input
            id="cashback-active"
            type="checkbox"
            disabled={disabled}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-input"
            {...register("isActive")}
          />
          <div>
            <label htmlFor="cashback-active" className="text-sm font-medium">
              Gerar cashback nas vendas
            </label>
            <p className="text-xs text-muted-foreground">
              Desligar só para de gerar. O saldo que os clientes já têm continua valendo até vencer.
            </p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SettingsField
            id="cashback-percentage"
            label="Porcentagem *"
            suffix="%"
            hint="Sobre o que o cliente pagou pelos produtos, sem o frete."
            error={errors.percentage?.message}
            disabled={disabled}
            registration={register("percentage")}
          />
          <div className="space-y-1">
            <MoneyInput
              id="cashback-min-purchase"
              name="minPurchaseAmount"
              control={control}
              label="Compra mínima para ganhar"
              disabled={disabled}
            />
            <p className="text-xs text-muted-foreground">Deixe vazio para gerar em qualquer compra.</p>
          </div>
          <SettingsField
            id="cashback-release"
            label="Prazo de devolução *"
            suffix="dias"
            integer
            hint="O cashback só pode ser usado depois dele: conta da venda no balcão ou da entrega do pedido."
            error={errors.releaseDays?.message}
            disabled={disabled}
            registration={register("releaseDays")}
          />
          <SettingsField
            id="cashback-validity"
            label="Validade *"
            suffix="dias"
            integer
            hint="Por quantos dias o cliente pode usar, a partir da liberação."
            error={errors.validityDays?.message}
            disabled={disabled}
            registration={register("validityDays")}
          />
        </div>
      </CardContent>
    </Card>
  );
}
