import React from "react";
import type { UseFormReturn } from "react-hook-form";

import { MoneyInput } from "@/components/forms/money-input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { CashbackSettingsValues } from "@/lib/cashback";

import { SettingsField } from "./settings-field";

/** Como o cliente usa: mínimo a pagar (a venda nunca sai de graça) e limite por venda. */
export function RedemptionCard({
  form,
  disabled,
}: {
  form: UseFormReturn<CashbackSettingsValues>;
  disabled: boolean;
}) {
  const { register, control, watch, formState: { errors } } = form;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Como o cliente usa</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="max-w-md space-y-1">
          <MoneyInput
            id="cashback-min-payable"
            name="minPayableAmount"
            control={control}
            label="Mínimo a pagar na compra *"
            disabled={disabled}
          />
          <p className="text-xs text-muted-foreground">
            Quanto o cliente sempre paga nos produtos, sem contar o frete. Com mínimo de R$ 50,00, uma
            compra de R$ 100,00 aceita até R$ 50,00 de cashback.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            disabled={disabled}
            className="h-4 w-4 shrink-0 rounded border-input"
            {...register("limitRedeem")}
          />
          Limitar também a uma parte da compra
        </label>
        {watch("limitRedeem") ? (
          <div className="max-w-md">
            <SettingsField
              id="cashback-max-redeem"
              label="Limite por venda *"
              suffix="%"
              hint="Com 30%, uma compra de R$ 200,00 aceita até R$ 60,00 de cashback."
              error={errors.maxRedeemPercentage?.message}
              disabled={disabled}
              registration={register("maxRedeemPercentage")}
            />
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
