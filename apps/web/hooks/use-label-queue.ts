import type {
  ApiResponse,
  LabelQueueEntryResponse,
  LabelSuggestionLine,
  LabelSuggestionsResponse,
} from "@erp/shared-types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import api from "@/lib/api";

import { labelKeys } from "./use-labels";

export const labelQueueKey = [...labelKeys.all, "queue"] as const;

export interface LabelQueueAddition {
  productId: string;
  variantId?: string;
  quantity: number;
}

export interface LabelSuggestionsParams {
  source: "entries" | "price-changes";
  /** `YYYY-MM-DD`, in the store's timezone. */
  from: string;
  warehouseId?: string;
}

/** The company's print queue: what someone put aside to print later. */
export function useLabelQueue(enabled = true) {
  return useQuery({
    queryKey: labelQueueKey,
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<LabelQueueEntryResponse[]>>("/labels/queue");
      return data.data;
    },
    enabled,
  });
}

export function useAddToLabelQueue() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (items: LabelQueueAddition[]) => {
      const { data } = await api.post<ApiResponse<{ queued: number }>>("/labels/queue", { items });
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: labelQueueKey }),
  });
}

/** Takes the given lines out; with no keys, empties the queue. */
export function useRemoveFromLabelQueue() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (keys: string[] | undefined) => {
      const { data } = await api.post<ApiResponse<{ removed: number }>>("/labels/queue/remove", keys ? { keys } : {});
      return data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: labelQueueKey }),
  });
}

/** What entered the stock, or changed price, since a day: the lines and how many labels each. */
export function useLabelSuggestions() {
  return useMutation({
    mutationFn: async (params: LabelSuggestionsParams): Promise<LabelSuggestionLine[]> => {
      const { data } = await api.post<ApiResponse<LabelSuggestionsResponse>>("/labels/suggestions", params);
      return data.data.lines;
    },
  });
}
