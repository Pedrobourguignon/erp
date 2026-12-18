"use client";

import type { CashbackSettings } from "@erp/shared-types";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Save } from "lucide-react";
import React from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useUpdateCashbackSettings } from "@/hooks/use-cashback";
import { useInvalidSubmit } from "@/hooks/use-invalid-submit";
import {
  cashbackSettingsSchema,
  settingsExample,
  toSettingsPayload,
  toSettingsValues,
  type CashbackSettingsValues,
} from "@/lib/cashback";
import { getMutationErrorMessage } from "@/lib/mutation-error";

import { EarningCard } from "./earning-card";
import { RedemptionCard } from "./redemption-card";

const FIELD_LABELS = {
  percentage: "Porcentagem",
  releaseDays: "Prazo de devolução",
  validityDays: "Validade",
  minPurchaseAmount: "Compra mínima",
  minPayableAmount: "Mínimo a pagar",
  maxRedeemPercentage: "Limite por venda",
};

export function CashbackSettingsForm({
  settings,
  canManage,
}: {
  settings: CashbackSettings;
  canManage: boolean;
}) {
  const { addToast } = useToast();
  const onInvalid = useInvalidSubmit(undefined, FIELD_LABELS);
  const update = useUpdateCashbackSettings();
  const form = useForm<CashbackSettingsValues>({
    resolver: zodResolver(cashbackSettingsSchema),
    mode: "onTouched",
    defaultValues: toSettingsValues(settings),
  });
  const example = settingsExample(form.watch());

  const onSubmit = async (values: CashbackSettingsValues) => {
    try {
      const saved = await update.mutateAsync(toSettingsPayload(values));
      form.reset(toSettingsValues(saved));
      addToast(
        saved.isActive
          ? "Regras salvas. As próximas vendas já geram cashback."
          : "Regras salvas. O cashback está desligado: marque “Gerar cashback nas vendas” para começar.",
        "success"
      );
    } catch (error) {
      addToast(getMutationErrorMessage(error, "Não foi possível salvar. Tente novamente."), "error");
    }
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} noValidate className="space-y-6">
      <EarningCard form={form} disabled={!canManage} />
      <RedemptionCard form={form} disabled={!canManage} />

      <div className="rounded-lg border bg-muted/30 p-4 text-sm" data-testid="cashback-example" aria-live="polite">
        <p className="font-medium">Exemplo</p>
        {example ? (
          <>
            <p className="mt-1">{example.earning}</p>
            <p className="mt-1">{example.redemption}</p>
          </>
        ) : (
          <p className="mt-1 text-muted-foreground">Corrija os campos destacados para ver o exemplo.</p>
        )}
        <p className="mt-2 text-xs text-muted-foreground">
          Mudar as regras vale para as próximas vendas. O cashback que os clientes já ganharam não muda.
        </p>
      </div>

      {canManage ? (
        <div className="flex justify-end">
          <Button type="submit" disabled={update.isPending}>
            {update.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Salvar regras
          </Button>
        </div>
      ) : null}
    </form>
  );
}
