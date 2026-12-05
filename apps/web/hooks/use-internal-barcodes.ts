import type { ApiResponse } from "@erp/shared-types";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import api from "@/lib/api";

import { labelKeys } from "./use-labels";
import { productKeys } from "./use-products";

export interface FillBarcodesResult {
  generated: number;
  alreadyHad: number;
}

/** The next in-store code (EAN-13, prefix 20), for the product form to fill in. */
export function useNextBarcode() {
  return useMutation({
    mutationFn: async () => {
      const { data } = await api.post<ApiResponse<{ code: string }>>("/products/barcodes/next");
      return data.data.code;
    },
  });
}

/** In-store codes for the picked products (and their variants) that have none. */
export function useFillBarcodes() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (productIds: string[]) => {
      const { data } = await api.post<ApiResponse<FillBarcodesResult>>("/products/barcodes/fill", { productIds });
      return data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: productKeys.all });
      // Labels print the code: the print screen must read it again.
      void queryClient.invalidateQueries({ queryKey: labelKeys.all });
    },
  });
}
