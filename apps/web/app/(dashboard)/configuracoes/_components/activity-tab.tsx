"use client";

import type { AuditAction, AuditLogEntry } from "@erp/shared-types";
import React, { useCallback, useState } from "react";

import { EntityFilterSelect } from "@/components/forms/entity-filter-select";
import { DataTable, type ColumnDef } from "@/components/tables/data-table";
import { DateRangeFilter } from "@/components/tables/date-range-filter";
import { FilterPanel } from "@/components/tables/filter-panel";
import { useAuditLog } from "@/hooks/use-audit";
import { useFilters } from "@/hooks/use-filters";
import { useUsers } from "@/hooks/use-users";
import { AUDIT_ACTION_OPTIONS, describeAudit } from "@/lib/audit-labels";
import { formatDateTime, isInvertedRange } from "@/lib/utils";

const LIMIT = 20;

const columns: ColumnDef<AuditLogEntry>[] = [
  {
    id: "createdAt",
    header: "Quando",
    role: "meta",
    width: "13rem",
    accessor: (row) => formatDateTime(row.createdAt),
  },
  {
    id: "user",
    header: "Quem",
    role: "secondary",
    width: "14rem",
    accessor: (row) => row.user?.name ?? "Sistema",
  },
  {
    id: "description",
    header: "O que fez",
    role: "primary",
    accessor: (row) => describeAudit(row),
  },
  {
    id: "ip",
    header: "IP",
    role: "hidden-mobile",
    width: "9rem",
    accessor: (row) => row.ip ?? "—",
  },
];

/**
 * Histórico de atividades: quem fez o quê, quando e de onde. Só quem tem
 * `audit:read` chega aqui (a aba some para os demais e a API recusa com 403).
 */
export function ActivityTab() {
  const [page, setPage] = useState(1);
  const resetPage = useCallback(() => setPage(1), []);
  const filters = useFilters({ userId: "", action: "", from: "", to: "" }, resetPage);
  const { userId, action, from, to } = filters.values;

  const users = useUsers();
  const { data, isLoading, error, refetch } = useAuditLog({
    page,
    limit: LIMIT,
    userId: userId || undefined,
    action: (action || undefined) as AuditAction | undefined,
    from: from || undefined,
    to: to || undefined,
  });

  return (
    <DataTable<AuditLogEntry>
      filters={
        <FilterPanel values={filters.values} onClear={filters.clear}>
          <EntityFilterSelect
            id="filtro-pessoa"
            label="Pessoa"
            allLabel="Todas as pessoas"
            value={userId}
            onChange={(value) => filters.set("userId", value)}
            options={(users.data?.data ?? []).map((u) => ({ value: u.id, label: u.name }))}
            isLoading={users.isLoading}
            error={users.error}
          />
          <EntityFilterSelect
            id="filtro-acao"
            label="Ação"
            allLabel="Todas as ações"
            value={action}
            onChange={(value) => filters.set("action", value)}
            options={AUDIT_ACTION_OPTIONS}
          />
          <DateRangeFilter
            from={from}
            to={to}
            onFromChange={(value) => filters.set("from", value)}
            onToChange={(value) => filters.set("to", value)}
            inverted={isInvertedRange(from, to)}
          />
        </FilterPanel>
      }
      columns={columns}
      data={data?.data ?? []}
      pagination={{ page, limit: LIMIT, total: data?.meta?.total ?? 0 }}
      onPageChange={setPage}
      isLoading={isLoading}
      error={error}
      onRetry={() => void refetch()}
      emptyMessage="Nenhuma atividade encontrada"
      emptyDescription="Ajuste os filtros ou o período."
    />
  );
}
