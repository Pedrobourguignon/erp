"use client";

import { Loader2, Plus } from "lucide-react";
import Link from "next/link";
import React, { useCallback, useState } from "react";

import { Can } from "@/components/auth/can";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useLabelPrint } from "@/hooks/use-label-print";
import { getMutationErrorMessage } from "@/lib/mutation-error";
import { pluralize } from "@/lib/utils";

import { PrintActions } from "./print-actions";
import { PrintAddProducts } from "./print-add-products";
import { PrintBulkBar } from "./print-bulk-bar";
import { PrintGroupCard } from "./print-group-card";
import { PrintLinesTable } from "./print-lines-table";
import { PrintSources } from "./print-sources";
import { QueueDoneDialog } from "./queue-done-dialog";

export interface LabelPrintWorkspaceProps {
  initialProductIds: string[];
}

function NoTemplates() {
  return (
    <Card className="p-6 text-center">
      <p className="font-medium">Crie um modelo de etiqueta antes de imprimir.</p>
      <p className="mt-1 text-sm text-muted-foreground">O modelo diz o papel (rolo térmico ou folha A4) e o que vai na etiqueta.</p>
      <Can permission="labels:manage" mode="disable">
        <Button asChild className="mt-3"><Link href="/estoque/etiquetas"><Plus className="mr-2 h-4 w-4" />Criar modelo</Link></Button>
      </Can>
    </Card>
  );
}

export function LabelPrintWorkspace({ initialProductIds }: LabelPrintWorkspaceProps) {
  const ws = useLabelPrint(initialProductIds);
  const [askQueue, setAskQueue] = useState(false);
  const hasQueueLines = ws.queueKeys.length > 0;
  const printed = useCallback(() => {
    if (hasQueueLines) {setAskQueue(true);}
  }, [hasQueueLines]);

  if (ws.templatesError) {
    return <Card className="p-4 text-sm text-destructive">{getMutationErrorMessage(ws.templatesError, "Não foi possível carregar os modelos de etiqueta.")}</Card>;
  }
  if (!ws.isLoading && ws.templates.length === 0) {return <NoTemplates />;}

  return (
    <div className="space-y-4">
      <Card className="p-4"><PrintAddProducts onAdd={ws.addProducts} /></Card>
      <Card className="p-4"><PrintSources warehouseId={ws.warehouseId} onWarehouse={ws.setWarehouseId} onLines={ws.addLines} /></Card>

      {ws.error ? (
        <Card className="p-4 text-sm text-destructive">{getMutationErrorMessage(ws.error, "Não foi possível carregar os produtos para etiqueta.")}</Card>
      ) : ws.items.length === 0 ? (
        <Card className="flex min-h-32 items-center justify-center p-6 text-sm text-muted-foreground">
          {ws.isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : "Adicione produtos para montar as etiquetas."}
        </Card>
      ) : (
        <Card className="space-y-4 p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">{pluralize(ws.items.length, "linha")}</h2>
            <Button type="button" variant="ghost" size="sm" onClick={ws.clear}>Limpar tudo</Button>
          </div>
          <PrintBulkBar
            templates={ws.templates}
            batchTemplate={ws.batchTemplate}
            onBatchTemplate={ws.setBatchTemplate}
            warehouseId={ws.warehouseId}
            onWarehouse={ws.setWarehouseId}
            onSameQuantity={ws.applySameQuantity}
            onStockQuantity={ws.applyStockQuantities}
          />
          <PrintLinesTable
            items={ws.items}
            templates={ws.templates}
            quantities={ws.quantities}
            overrides={ws.overrides}
            batchTemplate={ws.batchTemplate}
            onQuantity={ws.setQuantity}
            onOverride={ws.setOverride}
            onRemove={ws.removeItem}
          />
        </Card>
      )}

      {ws.plan.groups.map((group) => (
        <PrintGroupCard
          key={group.template.id}
          group={group}
          startAt={ws.startAt[group.template.id] ?? 0}
          onStartAt={(position) => ws.setStartAt(group.template.id, position)}
        />
      ))}

      {ws.items.length > 0 && (
        <div className="sticky bottom-0 z-10 -mx-1 rounded-md border bg-background p-3 shadow-md">
          <PrintActions plan={ws.plan} onPrinted={printed} />
        </div>
      )}
      <QueueDoneDialog open={askQueue} keys={ws.queueKeys} onOpenChange={setAskQueue} />
    </div>
  );
}
