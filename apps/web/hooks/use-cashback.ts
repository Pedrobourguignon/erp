import type {
  ApiResponse,
  CashbackBalanceRow,
  CashbackCustomerSummary,
  CashbackSettings,
  CashbackStatementEntry,
  CashbackTotals,
  PaginatedResponse,
} from "@erp/shared-types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import api from "@/lib/api";

// ─── Types ─────────────────────────────────────────────────────────────

export type UpdateCashbackSettingsPayload = Omit<CashbackSettings, "configured">;

export type CashbackBalanceSort = "name" | "available" | "pending" | "nextExpirationAt";

export interface CashbackBalancesParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: CashbackBalanceSort;
  sortOrder?: "asc" | "desc";
}

// ─── Query keys ────────────────────────────────────────────────────────

export const cashbackKeys = {
  all: ["cashback"] as const,
  settings: () => [...cashbackKeys.all, "settings"] as const,
  balances: (params: CashbackBalancesParams) => [...cashbackKeys.all, "balances", params] as const,
  customer: (id: string) => [...cashbackKeys.all, "customer", id] as const,
  statement: (id: string, page: number, limit: number) =>
    [...cashbackKeys.all, "statement", id, page, limit] as const,
};

/**
 * Saldo é dinheiro e muda com a venda de outro caixa, o estorno e a virada do
 * dia: toda tela que o mostra consulta de novo ao abrir.
 */
const ALWAYS_FRESH = { staleTime: 0 } as const;

// ─── Hooks ─────────────────────────────────────────────────────────────

export function useCashbackSettings() {
  return useQuery({
    queryKey: cashbackKeys.settings(),
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<CashbackSettings>>("/cashback/settings");
      return data.data;
    },
    ...ALWAYS_FRESH,
    // O formulário copia as regras ao abrir: nunca a partir de uma cópia antiga.
    gcTime: 0,
  });
}

export function useUpdateCashbackSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: UpdateCashbackSettingsPayload) => {
      const { data } = await api.put<ApiResponse<CashbackSettings>>("/cashback/settings", payload);
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cashbackKeys.all }),
  });
}

export function useCashbackBalances(params: CashbackBalancesParams) {
  return useQuery({
    queryKey: cashbackKeys.balances(params),
    queryFn: async () => {
      const { data } = await api.get<
        PaginatedResponse<CashbackBalanceRow> & { totals: CashbackTotals }
      >("/cashback/balances", { params });
      return data;
    },
    placeholderData: (previous) => previous,
    ...ALWAYS_FRESH,
  });
}

export function useCustomerCashback(customerId: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: cashbackKeys.customer(customerId),
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<CashbackCustomerSummary>>(
        `/cashback/customers/${customerId}`
      );
      return data.data;
    },
    enabled: !!customerId && (options.enabled ?? true),
    ...ALWAYS_FRESH,
  });
}

export function useCashbackStatement(customerId: string, page: number, limit: number) {
  return useQuery({
    queryKey: cashbackKeys.statement(customerId, page, limit),
    queryFn: async () => {
      const { data } = await api.get<PaginatedResponse<CashbackStatementEntry>>(
        `/cashback/customers/${customerId}/statement`,
        { params: { page, limit } }
      );
      return data;
    },
    enabled: !!customerId,
    placeholderData: (previous) => previous,
    ...ALWAYS_FRESH,
  });
}
