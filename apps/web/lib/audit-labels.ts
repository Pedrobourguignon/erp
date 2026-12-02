import type { AuditAction } from "@erp/shared-types";

const ACTION_LABELS: Record<AuditAction, string> = {
  CREATE: "Criação",
  UPDATE: "Alteração",
  DELETE: "Exclusão",
  LOGIN: "Entrada",
  LOGOUT: "Saída",
  EXPORT: "Exportação",
  IMPORT: "Importação",
};

const ENTITY_LABELS: Record<string, string> = {
  Order: "Pedido",
  Product: "Produto",
  User: "Usuário",
  UserInvite: "Convite",
  CashRegisterSession: "Sessão de caixa",
  FinancialTransaction: "Transação financeira",
  AccountsReceivable: "Conta a receber",
  AccountsPayable: "Conta a pagar",
};

export function auditActionLabel(action: AuditAction): string {
  return ACTION_LABELS[action];
}

export const AUDIT_ACTION_OPTIONS = (Object.keys(ACTION_LABELS) as AuditAction[]).map((value) => ({
  value,
  label: ACTION_LABELS[value],
}));

/**
 * O que a pessoa fez, em uma frase. Os registros novos já trazem a frase
 * pronta; os antigos (só financeiro) caem em "Alteração em Pedido".
 */
export function describeAudit(entry: {
  action: AuditAction;
  entity: string;
  description: string | null;
}): string {
  if (entry.description) {
    return entry.description;
  }
  return `${ACTION_LABELS[entry.action]} em ${ENTITY_LABELS[entry.entity] ?? entry.entity}`;
}
