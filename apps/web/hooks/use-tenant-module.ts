import { hasTenantModule, type TenantModule } from "@erp/constants";

import { useTenant } from "@/hooks/use-tenant";

/**
 * A empresa tem o módulo? Quem liga é o dono do HubScale (npm run
 * tenant:modules). Enquanto a empresa carrega, responde "não": é melhor o
 * campo aparecer um instante depois do que piscar para quem não tem o módulo.
 */
export function useTenantModule(module: TenantModule) {
  const { data, isLoading, isError, refetch } = useTenant();
  return {
    enabled: hasTenantModule(data?.modules, module),
    isLoading,
    /** Nunca soube: com a empresa já em memória, uma falha ao atualizar não conta. */
    isError: isError && !data,
    refetch,
  };
}
