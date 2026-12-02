import { describe, expect, it } from 'vitest';

import { AUDIT_ACTION_OPTIONS, auditActionLabel, describeAudit } from './audit-labels';

describe('auditActionLabel', () => {
  it.each([
    ['CREATE', 'Criação'],
    ['UPDATE', 'Alteração'],
    ['DELETE', 'Exclusão'],
    ['LOGIN', 'Entrada'],
    ['LOGOUT', 'Saída'],
    ['EXPORT', 'Exportação'],
    ['IMPORT', 'Importação'],
  ] as const)('%s → %s', (action, label) => {
    expect(auditActionLabel(action)).toBe(label);
  });
});

describe('describeAudit', () => {
  it('usa a frase gravada pela API', () => {
    expect(
      describeAudit({ action: 'UPDATE', entity: 'Order', description: 'Cancelou o pedido PED-1' })
    ).toBe('Cancelou o pedido PED-1');
  });

  it('registro antigo, sem frase, vira "Alteração em Pedido" em pt-BR', () => {
    expect(describeAudit({ action: 'UPDATE', entity: 'Order', description: null })).toBe(
      'Alteração em Pedido'
    );
    expect(describeAudit({ action: 'CREATE', entity: 'FinancialTransaction', description: null })).toBe(
      'Criação em Transação financeira'
    );
  });

  it('entidade desconhecida mantém o nome técnico', () => {
    expect(describeAudit({ action: 'DELETE', entity: 'Coisa', description: null })).toBe(
      'Exclusão em Coisa'
    );
  });
});

describe('AUDIT_ACTION_OPTIONS', () => {
  it('oferece todas as ações para o filtro', () => {
    expect(AUDIT_ACTION_OPTIONS.map((o) => o.value)).toEqual([
      'CREATE',
      'UPDATE',
      'DELETE',
      'LOGIN',
      'LOGOUT',
      'EXPORT',
      'IMPORT',
    ]);
  });
});
