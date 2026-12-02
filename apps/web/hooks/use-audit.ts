import type {
  ApiResponse,
  AuditAction,
  AuditLogEntry,
  OrderActivityEntry,
  PaginatedResponse,
} from "@erp/shared-types";
import { useQuery } from "@tanstack/react-query";

import api from "@/lib/api";

export interface AuditLogFilters {
  page: number;
  limit: number;
  userId?: string;
  entity?: string;
  entityId?: string;
  action?: AuditAction;
  /** Dia civil `YYYY-MM-DD`. */
  from?: string;
  to?: string;
}

export const auditKeys = {
  all: ["audit"] as const,
  list: (filters: AuditLogFilters) => [...auditKeys.all, "list", filters] as const,
  order: (orderId: string) => [...auditKeys.all, "order", orderId] as const,
};

/** Histórico da equipe (`audit:read`). Só os filtros aplicados vão na consulta. */
export function useAuditLog(filters: AuditLogFilters) {
  return useQuery({
    queryKey: auditKeys.list(filters),
    queryFn: async () => {
      const params = Object.fromEntries(
        Object.entries(filters).filter(([, value]) => value !== undefined && value !== "")
      );
      const { data } = await api.get<PaginatedResponse<AuditLogEntry>>("/audit", { params });
      return data;
    },
    placeholderData: (prev) => prev,
  });
}

/** Quem fez o quê num pedido. */
export function useOrderActivity(orderId: string) {
  return useQuery({
    queryKey: auditKeys.order(orderId),
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<OrderActivityEntry[]>>(
        `/orders/${orderId}/activity`
      );
      return data.data;
    },
    enabled: !!orderId,
  });
}
