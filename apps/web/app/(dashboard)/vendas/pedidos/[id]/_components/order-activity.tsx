"use client";

import React from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useOrderActivity } from "@/hooks/use-audit";
import { describeAudit } from "@/lib/audit-labels";
import { getMutationErrorMessage } from "@/lib/mutation-error";
import { formatDateTime } from "@/lib/utils";

interface OrderActivityProps {
  orderId: string;
}

/** Quem fez o quê neste pedido: criação, cancelamento, estorno, troca. */
export function OrderActivity({ orderId }: OrderActivityProps) {
  const { data, isLoading, error } = useOrderActivity(orderId);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Quem fez o quê</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando atividades...</p>
        ) : error ? (
          <p className="text-sm text-destructive">
            {getMutationErrorMessage(error, "Não foi possível carregar as atividades.")}
          </p>
        ) : !data || data.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhuma atividade registrada. O registro de quem fez cada ação começou depois deste
            pedido ser criado.
          </p>
        ) : (
          <ol className="space-y-3">
            {data.map((entry) => (
              <li key={entry.id} className="min-w-0 text-sm">
                <p className="wrap-break-word">{describeAudit({ ...entry, entity: "Order" })}</p>
                <p className="text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">{entry.user?.name ?? "Sistema"}</span>
                  {" · "}
                  {formatDateTime(entry.createdAt)}
                </p>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
