"use client";

import React, { useCallback, useMemo, useState } from "react";

import { RequirePermission } from "@/components/auth/require-permission";
import { ListPageHeader } from "@/components/layouts/list-page-header";
import { DataTable, type SortState } from "@/components/tables/data-table";
import { ListSearch } from "@/components/tables/list-search";
import { useCashbackBalances, type CashbackBalanceSort } from "@/hooks/use-cashback";
import { useFilters } from "@/hooks/use-filters";

import { AmountCard } from "./_components/amount-card";
import { balanceColumns, type BalanceTableRow } from "./_components/balance-columns";

/** Teto do filtro na API. */
const SEARCH_MAX_LENGTH = 255;

function CashbackBalances() {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [sort, setSort] = useState<SortState | null>(null);
  const resetPage = useCallback(() => setPage(1), []);
  const filters = useFilters({ search: "" }, resetPage);
  const search = filters.values.search.trim();

  const { data, isLoading, error, refetch } = useCashbackBalances({
    page,
    limit,
    search: search.slice(0, SEARCH_MAX_LENGTH) || undefined,
    sortBy: sort?.column as CashbackBalanceSort | undefined,
    sortOrder: sort?.direction,
  });
  const rows = useMemo<BalanceTableRow[]>(
    () => (data?.data ?? []).map((row) => ({ ...row, id: row.customer.id })),
    [data]
  );
  const totals = error ? undefined : data?.totals;

  return (
    <div className="space-y-4">
      <ListPageHeader
        title="Cashback"
        description="Quanto cada cliente tem para usar na próxima compra."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <AmountCard
          label={search ? "Disponível nesta busca" : "Disponível para os clientes"}
          value={totals?.available}
          hint="Pode ser usado em uma nova compra"
          isLoading={isLoading}
          testId="cashback-total-available"
        />
        <AmountCard
          label={search ? "A liberar nesta busca" : "A liberar"}
          value={totals?.pending}
          hint="Ainda no prazo de devolução da compra"
          isLoading={isLoading}
          testId="cashback-total-pending"
        />
      </div>

      <DataTable<BalanceTableRow>
        toolbar={
          <ListSearch
            value={filters.values.search}
            onChange={(value) => filters.set("search", value)}
            placeholder="Buscar por nome, documento, telefone ou e-mail..."
            className="w-full sm:w-96"
          />
        }
        columns={balanceColumns}
        data={rows}
        pagination={{ page, limit, total: data?.meta?.total ?? 0 }}
        onPageChange={setPage}
        onLimitChange={(next) => {
          setLimit(next);
          setPage(1);
        }}
        sort={sort}
        onSortChange={(next) => {
          setSort(next);
          setPage(1);
        }}
        isLoading={isLoading}
        error={error}
        onRetry={() => void refetch()}
        emptyMessage={search ? `Nenhum cliente com cashback para "${search}"` : "Nenhum cliente com cashback"}
        emptyDescription={
          search
            ? "Confira a grafia ou tente um termo mais curto."
            : "O crédito aparece aqui depois da primeira venda com o cashback ligado."
        }
      />
    </div>
  );
}

export default function CashbackPage() {
  return (
    <RequirePermission permission="customers:read" subject="os clientes com cashback">
      <CashbackBalances />
    </RequirePermission>
  );
}
