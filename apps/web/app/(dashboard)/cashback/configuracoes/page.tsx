"use client";

import { Loader2, RefreshCw } from "lucide-react";
import React from "react";

import { ListPageHeader } from "@/components/layouts/list-page-header";
import { Button } from "@/components/ui/button";
import { useCashbackSettings } from "@/hooks/use-cashback";
import { usePermissions } from "@/hooks/use-permissions";

import { CashbackSettingsForm } from "./_components/settings-form";

export default function CashbackSettingsPage() {
  const { data, isLoading, refetch } = useCashbackSettings();
  const { can } = usePermissions();
  const canManage = can("cashback:manage");

  return (
    <div className="max-w-3xl space-y-6">
      <ListPageHeader
        title="Configurações do cashback"
        description="Quanto o cliente ganha, quando pode usar e quanto cada venda aceita."
      />
      {!canManage ? (
        <p className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
          Você pode ver as regras. Só o proprietário e o administrador podem mudá-las.
        </p>
      ) : null}
      {data && !data.configured ? (
        <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
          O cashback ainda não foi configurado. Os valores abaixo são uma sugestão e só passam a valer depois de salvos.
        </p>
      ) : null}
      {isLoading ? <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /> : null}
      {data ? <CashbackSettingsForm settings={data} canManage={canManage} /> : null}
      {!data && !isLoading ? (
        <div className="flex flex-col items-start gap-3 rounded-lg border p-6">
          <p className="text-sm text-muted-foreground">Não foi possível carregar as regras do cashback.</p>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Tentar novamente
          </Button>
        </div>
      ) : null}
    </div>
  );
}
