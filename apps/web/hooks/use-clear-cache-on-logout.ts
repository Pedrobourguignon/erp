"use client";

import type { QueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { useAuthStore } from "@/stores/auth.store";

/**
 * Sair limpa o que estava em memória. Sem isto, entrar em outra empresa na
 * mesma aba mostrava por até um minuto os dados (e os módulos) da anterior.
 */
export function useClearCacheOnLogout(queryClient: QueryClient) {
  useEffect(
    () =>
      useAuthStore.subscribe((state, previous) => {
        if (previous.token && !state.token) {queryClient.clear();}
      }),
    [queryClient]
  );
}
