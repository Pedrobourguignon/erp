import type {
  ApiResponse,
  LabelItemsResponse,
  LabelTemplateResponse,
} from "@erp/shared-types";
import type { LabelElement, LabelLayout } from "@erp/validators";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import api from "@/lib/api";

/** A template with its design typed — the API sends `elements` as JSON. */
export type LabelTemplate = Omit<LabelTemplateResponse, "elements"> & { elements: LabelElement[] };

export type LabelTemplatePayload = LabelLayout & {
  name: string;
  elements: LabelElement[];
  isDefault?: boolean;
  categoryIds?: string[];
  brandIds?: string[];
};

export interface LabelItemsParams {
  productIds?: string[];
  categoryId?: string;
  brandId?: string;
  search?: string;
  status?: "ACTIVE" | "INACTIVE" | "DRAFT";
  warehouseId?: string;
}

export const labelKeys = {
  all: ["labels"] as const,
  templates: () => [...labelKeys.all, "templates"] as const,
  template: (id: string) => [...labelKeys.templates(), id] as const,
  items: (params: LabelItemsParams) => [...labelKeys.all, "items", params] as const,
};

export function useLabelTemplates() {
  return useQuery({
    queryKey: labelKeys.templates(),
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<LabelTemplate[]>>("/labels/templates");
      return data.data;
    },
  });
}

export function useLabelTemplate(id: string | undefined) {
  return useQuery({
    queryKey: labelKeys.template(id ?? ""),
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<LabelTemplate>>(`/labels/templates/${id}`);
      return data.data;
    },
    enabled: Boolean(id),
  });
}

/** The printable lines. `null` while the user has not picked anything. */
export function useLabelItems(params: LabelItemsParams | null) {
  return useQuery({
    queryKey: labelKeys.items(params ?? {}),
    queryFn: async () => {
      const { data } = await api.post<ApiResponse<LabelItemsResponse>>("/labels/items", params);
      return data.data;
    },
    enabled: params !== null,
    placeholderData: (previous) => previous,
  });
}

/** Templates and lines change together: a category moved to another template reroutes its lines. */
function useInvalidateLabels() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: labelKeys.all });
}

export function useCreateLabelTemplate() {
  const invalidate = useInvalidateLabels();
  return useMutation({
    mutationFn: async (payload: LabelTemplatePayload) => {
      const { data } = await api.post<ApiResponse<LabelTemplate>>("/labels/templates", payload);
      return data.data;
    },
    onSuccess: invalidate,
  });
}

export function useUpdateLabelTemplate() {
  const invalidate = useInvalidateLabels();
  return useMutation({
    mutationFn: async ({ id, ...payload }: Partial<LabelTemplatePayload> & { id: string }) => {
      const { data } = await api.patch<ApiResponse<LabelTemplate>>(`/labels/templates/${id}`, payload);
      return data.data;
    },
    onSuccess: invalidate,
  });
}

export function useDuplicateLabelTemplate() {
  const invalidate = useInvalidateLabels();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.post<ApiResponse<LabelTemplate>>(`/labels/templates/${id}/duplicate`);
      return data.data;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteLabelTemplate() {
  const invalidate = useInvalidateLabels();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/labels/templates/${id}`);
      return id;
    },
    onSuccess: invalidate,
  });
}

/** "Add every product of this filter": the ids of the products the filter brings. */
export function useProductsForLabels() {
  return useMutation({
    mutationFn: async (filter: Omit<LabelItemsParams, "productIds" | "warehouseId">) => {
      const { data } = await api.post<ApiResponse<LabelItemsResponse>>("/labels/items", filter);
      return [...new Set(data.data.items.map((item) => item.productId))];
    },
  });
}
