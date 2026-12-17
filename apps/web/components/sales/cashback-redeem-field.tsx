"use client";

import { maxCashbackRedemption } from "@erp/validators";
import { RefreshCw } from "lucide-react";
import React, { useEffect, useRef } from "react";
import { useController, type Control, type FieldValues, type Path } from "react-hook-form";

import { MoneyInput } from "@/components/forms/money-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useCustomerCashback } from "@/hooks/use-cashback";
import { usePermissions } from "@/hooks/use-permissions";
import { useTenantModule } from "@/hooks/use-tenant-module";
import { cashbackIssue, formatPercent, formatStoreDay } from "@/lib/cashback";
import { formatCurrency } from "@/lib/utils";

export interface CashbackFormValues extends FieldValues {
  customerId: string;
  cashback: number;
  /** O máximo desta venda; mantido por este componente para o schema conferir. */
  cashbackLimit: number;
}

interface CashbackRedeemFieldProps<T extends CashbackFormValues> {
  control: Control<T>;
  customerId: string;
  /** Produtos já com os descontos, sem frete. */
  productsTotal: number;
}

/** O resgate na venda. Não existe para empresa sem o módulo nem para quem não pode usar. */
export function CashbackRedeemField<T extends CashbackFormValues>(props: CashbackRedeemFieldProps<T>) {
  const { enabled } = useTenantModule("cashback");
  const { canAll } = usePermissions();
  const allowed = enabled && canAll(["cashback:read", "cashback:redeem", "customers:read"]);
  return allowed && props.customerId ? <RedeemCard {...props} /> : null;
}

function RedeemCard<T extends CashbackFormValues>({
  control,
  customerId,
  productsTotal,
}: CashbackRedeemFieldProps<T>) {
  const { data, isLoading, refetch, isFetching } = useCustomerCashback(customerId);
  const { field } = useController({ name: "cashback" as Path<T>, control });
  const { field: limitField } = useController({ name: "cashbackLimit" as Path<T>, control });
  const { value, onChange } = field;
  const { value: storedLimit, onChange: storeLimit } = limitField;

  const limit = data
    ? maxCashbackRedemption({ balance: data.available, productsTotal, ...data.rules })
    : 0;

  useEffect(() => {
    if (storedLimit !== limit) {storeLimit(limit);}
  }, [limit, storedLimit, storeLimit]);

  // O cashback é do cliente: trocar o cliente (ou tirá-lo) zera o que foi digitado.
  const reset = useRef(onChange);
  reset.current = onChange;
  useEffect(() => () => reset.current(0), [customerId]);

  if (isLoading) {
    return (
      <RedeemShell>
        <div className="h-10 animate-pulse rounded bg-muted" />
      </RedeemShell>
    );
  }
  if (!data) {
    return (
      <RedeemShell>
        <p className="text-sm text-muted-foreground">
          Não foi possível consultar o cashback deste cliente. A venda pode seguir sem ele.
        </p>
        <Button type="button" variant="outline" size="sm" disabled={isFetching} onClick={() => void refetch()}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Tentar novamente
        </Button>
      </RedeemShell>
    );
  }

  const issue = cashbackIssue(value, limit);
  const used = Number(value) || 0;
  return (
    <RedeemShell>
      <p className="text-sm">
        Disponível: <strong data-testid="redeem-available">{formatCurrency(data.available)}</strong>
        {data.pending > 0 ? (
          <span className="text-muted-foreground">
            {" "}· {formatCurrency(data.pending)} a liberar
            {data.nextReleaseAt ? ` a partir de ${formatStoreDay(data.nextReleaseAt)}` : ""}
          </span>
        ) : null}
      </p>
      {data.available > 0 || used > 0 ? (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
            <MoneyInput
              id="cashback-redeem"
              name={"cashback" as Path<T>}
              control={control}
              label="Usar cashback"
              error={issue ?? undefined}
              className="min-w-0 flex-1"
            />
            <div className="flex gap-2 sm:mt-7">
              <Button
                type="button"
                variant="outline"
                disabled={limit === 0 || used === limit}
                onClick={() => onChange(limit)}
              >
                Usar {formatCurrency(limit)}
              </Button>
              {used > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => onChange(0)}
                >
                  Remover cashback
                </Button>
              ) : null}
            </div>
          </div>
          <p className="text-xs text-muted-foreground" data-testid="redeem-rule">
            {redeemRule(productsTotal, limit, data.rules, !!issue)}
          </p>
        </>
      ) : null}
    </RedeemShell>
  );
}

function RedeemShell({ children }: { children: React.ReactNode }) {
  return (
    <Card data-testid="cashback-redeem-card">
      <CardHeader>
        <CardTitle className="text-lg">Cashback do cliente</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">{children}</CardContent>
    </Card>
  );
}

function redeemRule(
  productsTotal: number,
  limit: number,
  rules: { minPayableAmount: number; maxRedeemPercentage: number | null },
  hasIssue: boolean
): string {
  if (productsTotal <= 0) {return "Adicione os produtos para ver quanto dá para usar nesta venda.";}
  const minimum = `O cliente paga pelo menos ${formatCurrency(rules.minPayableAmount)} nos produtos`;
  const cap =
    rules.maxRedeemPercentage === null
      ? ""
      : ` e o cashback cobre até ${formatPercent(rules.maxRedeemPercentage)} da compra`;
  // O erro do campo já diz quanto cabe; aqui fica só o motivo.
  if (hasIssue) {return `${minimum}${cap}.`;}
  return limit === 0
    ? `Esta venda ainda não aceita cashback. ${minimum}.`
    : `Esta venda aceita até ${formatCurrency(limit)}. ${minimum}${cap}.`;
}
