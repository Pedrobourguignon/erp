"use client";

import { Gift } from "lucide-react";
import Link from "next/link";
import React from "react";

import { Can } from "@/components/auth/can";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useCustomerCashback } from "@/hooks/use-cashback";
import { useTenantModule } from "@/hooks/use-tenant-module";
import { formatStoreDay } from "@/lib/cashback";
import { formatCurrency } from "@/lib/utils";

/** O saldo de cashback na ficha do cliente, só para empresa com o módulo. */
export function CashbackSummary({ customerId }: { customerId: string }) {
  const { enabled } = useTenantModule("cashback");
  if (!enabled) {return null;}
  return (
    <Can allOf={["cashback:read", "customers:read"]}>
      <SummaryContent customerId={customerId} />
    </Can>
  );
}

function SummaryContent({ customerId }: { customerId: string }) {
  const { data, isLoading } = useCustomerCashback(customerId);

  const details = data
    ? [
        data.pending > 0
          ? `${formatCurrency(data.pending)} a liberar${data.nextReleaseAt ? ` a partir de ${formatStoreDay(data.nextReleaseAt)}` : ""}`
          : null,
        data.nextExpirationAt
          ? `${formatCurrency(data.nextExpirationAmount)} vencem em ${formatStoreDay(data.nextExpirationAt)}`
          : null,
      ].filter(Boolean)
    : [];

  return (
    <Card data-testid="customer-cashback">
      <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Gift className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Cashback disponível</p>
            {isLoading ? (
              <div className="mt-1 h-6 w-24 animate-pulse rounded bg-muted" />
            ) : (
              <p className={data ? "text-lg font-bold" : "text-sm text-muted-foreground"}>
                {data ? formatCurrency(data.available) : "Não foi possível consultar o saldo"}
              </p>
            )}
            {details.length > 0 ? (
              <p className="text-xs text-muted-foreground">{details.join(" · ")}</p>
            ) : null}
          </div>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href={`/cashback/${customerId}`}>Ver extrato</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
