"use client";

import type { TenantModule } from "@erp/constants";
import { Loader2 } from "lucide-react";
import { notFound } from "next/navigation";
import React from "react";

import { Button } from "@/components/ui/button";
import { useTenantModule } from "@/hooks/use-tenant-module";

/**
 * Guard de página de um módulo contratado. Sem o módulo a tela não existe: a
 * empresa vê o mesmo "página não encontrada" de qualquer endereço errado.
 * Falha ao consultar a empresa não é "não tem o módulo", então é dita à parte.
 */
export function RequireTenantModule({
  module,
  children,
}: {
  module: TenantModule;
  children: React.ReactNode;
}) {
  const { enabled, isLoading, isError, refetch } = useTenantModule(module);

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (isError) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-center">
        <p className="text-sm text-muted-foreground">Não foi possível carregar esta página.</p>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>
          Tentar novamente
        </Button>
      </div>
    );
  }
  if (!enabled) {notFound();}

  return <>{children}</>;
}
