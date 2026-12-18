"use client";

import React from "react";

import { RequirePermission } from "@/components/auth/require-permission";
import { RequireTenantModule } from "@/components/auth/require-tenant-module";

/** Todas as telas do módulo: sem ele contratado, nenhuma existe. */
export default function CashbackLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireTenantModule module="cashback">
      <RequirePermission permission="cashback:read" subject="o cashback">
        {children}
      </RequirePermission>
    </RequireTenantModule>
  );
}
