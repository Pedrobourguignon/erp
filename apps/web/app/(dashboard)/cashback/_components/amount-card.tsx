import React from "react";

import { Card, CardContent } from "@/components/ui/card";
import { Money } from "@/components/ui/money";

/** Um número do cashback com a explicação do que ele é. */
export function AmountCard({
  label,
  value,
  hint,
  isLoading = false,
  testId,
}: {
  label: string;
  /** `undefined` = não foi possível consultar; nunca vira R$ 0,00. */
  value: number | undefined;
  hint?: string;
  isLoading?: boolean;
  testId?: string;
}) {
  return (
    <Card>
      <CardContent className="space-y-1 p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        {isLoading ? (
          <div className="h-7 w-28 animate-pulse rounded bg-muted" />
        ) : (
          <p className="text-xl font-bold" data-testid={testId}>
            {value === undefined ? "—" : <Money value={value} />}
          </p>
        )}
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </CardContent>
    </Card>
  );
}
