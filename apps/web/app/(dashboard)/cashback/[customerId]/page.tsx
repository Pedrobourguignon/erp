"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import React, { useMemo, useState } from "react";

import { RequirePermission } from "@/components/auth/require-permission";
import { DataTable } from "@/components/tables/data-table";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { TruncatedText } from "@/components/ui/truncated-text";
import { useCashbackStatement, useCustomerCashback } from "@/hooks/use-cashback";
import { usePermissions } from "@/hooks/use-permissions";
import { getApiErrorStatus } from "@/lib/api-errors";
import { formatStoreDay } from "@/lib/cashback";
import { formatCurrency } from "@/lib/utils";

import { AmountCard } from "../_components/amount-card";
import { statementColumns } from "../_components/statement-columns";

function CustomerCashback({ customerId }: { customerId: string }) {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const { can } = usePermissions();
  const summary = useCustomerCashback(customerId);
  const statement = useCashbackStatement(customerId, page, limit);
  const canOpenOrder = can("orders:read");
  const columns = useMemo(() => statementColumns(canOpenOrder), [canOpenOrder]);

  if (getApiErrorStatus(summary.error) === 404) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">Cliente não encontrado</p>
        <Button variant="outline" asChild>
          <Link href="/cashback">Ver os saldos</Link>
        </Button>
      </div>
    );
  }

  const balance = summary.data;
  return (
    <div className="space-y-6">
      <div className="flex min-w-0 items-center gap-4">
        <Tooltip content="Voltar">
          <Button variant="ghost" size="icon" className="shrink-0" asChild>
            <Link href="/cashback" aria-label="Voltar para os saldos">
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
        </Tooltip>
        <div className="min-w-0">
          <TruncatedText
            as="h1"
            text={balance?.customer.name ?? "Extrato de cashback"}
            className="text-2xl font-bold tracking-tight sm:text-3xl"
          />
          <p className="text-sm text-muted-foreground">
            Extrato de cashback ·{" "}
            <Link href={`/clientes/${customerId}`} className="text-primary hover:underline">
              ver cadastro do cliente
            </Link>
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <AmountCard
          label="Disponível"
          value={balance?.available}
          hint="Pode ser usado em uma nova compra"
          isLoading={summary.isLoading}
          testId="cashback-available"
        />
        <AmountCard
          label="A liberar"
          value={balance?.pending}
          hint={balance?.nextReleaseAt ? `Próxima liberação em ${formatStoreDay(balance.nextReleaseAt)}` : undefined}
          isLoading={summary.isLoading}
          testId="cashback-pending"
        />
        <AmountCard
          label="Próximo vencimento"
          value={balance?.nextExpirationAmount}
          hint={
            balance?.nextExpirationAt
              ? `${formatCurrency(balance.nextExpirationAmount)} vencem em ${formatStoreDay(balance.nextExpirationAt)}`
              : undefined
          }
          isLoading={summary.isLoading}
          testId="cashback-expiring"
        />
      </div>

      <DataTable
        columns={columns}
        data={statement.data?.data ?? []}
        pagination={{ page, limit, total: statement.data?.meta?.total ?? 0 }}
        onPageChange={setPage}
        onLimitChange={(next) => {
          setLimit(next);
          setPage(1);
        }}
        isLoading={statement.isLoading}
        error={statement.error ?? summary.error}
        onRetry={() => {
          void statement.refetch();
          void summary.refetch();
        }}
        emptyMessage="Nenhum movimento de cashback"
        emptyDescription="O que o cliente ganhar e usar aparece aqui."
      />
    </div>
  );
}

export default function CustomerCashbackPage() {
  const { customerId } = useParams<{ customerId: string }>();
  return (
    <RequirePermission permission="customers:read" subject="o cashback deste cliente">
      <CustomerCashback customerId={customerId} />
    </RequirePermission>
  );
}
