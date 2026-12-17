/**
 * Módulos contratados por empresa (ARQUITETURA.md §5 e §6.3).
 *
 * Quem liga e desliga é o dono do HubScale; hoje pelo comando
 * `npm run tenant:modules -w @erp/api`, depois pela platform. Empresa sem o
 * módulo não vê nada dele, e o servidor recusa o que é só dele.
 */

export const TENANT_MODULES = ['cashback'] as const;

export type TenantModule = (typeof TENANT_MODULES)[number];

export const TENANT_MODULE_LABELS: Record<TenantModule, string> = {
  cashback: 'Cashback',
};

export const MODULE_NOT_ENABLED_MESSAGES: Record<TenantModule, string> = {
  cashback: 'O módulo Cashback não está ativo para esta empresa. Fale com o suporte do HubScale.',
};

export function hasTenantModule(
  modules: readonly string[] | null | undefined,
  module: TenantModule,
): boolean {
  return (modules ?? []).includes(module);
}

/** `' Cashback '` → `'cashback'`; nome que não é módulo → `null`. */
export function parseTenantModule(value: string): TenantModule | null {
  const name = value.trim().toLowerCase();
  return (TENANT_MODULES as readonly string[]).includes(name) ? (name as TenantModule) : null;
}
