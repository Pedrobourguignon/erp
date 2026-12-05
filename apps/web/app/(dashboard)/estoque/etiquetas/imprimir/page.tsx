"use client";

import { useSearchParams } from "next/navigation";
import React, { Suspense, useMemo } from "react";

import { RequirePermission } from "@/components/auth/require-permission";
import { LabelPrintWorkspace } from "@/components/labels/print/label-print-workspace";
import { ListPageHeader } from "@/components/layouts/list-page-header";

/** `?produtos=id1,id2` — the products picked on the product list. */
function PrintFromQuery() {
  const params = useSearchParams();
  const initial = useMemo(
    () => (params.get("produtos") ?? "").split(",").map((id) => id.trim()).filter(Boolean),
    [params],
  );
  return <LabelPrintWorkspace initialProductIds={initial} />;
}

export default function PrintLabelsPage() {
  return (
    <RequirePermission permission="labels:print" subject="a impressão de etiquetas">
      <div className="space-y-4">
        <ListPageHeader
          title="Imprimir etiquetas"
          description="Escolha os produtos e quantas etiquetas de cada. Cada produto sai no modelo da sua categoria, marca ou no padrão."
        />
        <Suspense>
          <PrintFromQuery />
        </Suspense>
      </div>
    </RequirePermission>
  );
}
