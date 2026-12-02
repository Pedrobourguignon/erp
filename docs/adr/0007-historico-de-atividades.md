# ADR 0007 — Histórico de atividades (quem fez o quê)

- **Status:** aceita
- **Data:** 01/12/2026

## Contexto

O ERP já tinha a tabela `AuditLog` e um interceptor genérico (`AuditInterceptor`), mas quase nada
gravava nela (só o financeiro) e o interceptor nunca foi ligado. Com vários usuários por empresa,
ninguém sabia dizer quem vendeu, deu desconto, cancelou, ajustou estoque ou mexeu na equipe.

## Decisão

1. **Gravação explícita nas operações-chave**, via `AuditService.record`, dentro do serviço que
   executa a operação — não pelo interceptor genérico. O interceptor deduz a entidade pela URL e
   grava o corpo inteiro da resposta (inclusive dado pessoal); o log ficaria ilegível e arriscado.
2. **Cada registro leva uma frase pronta em pt-BR** (`description`, dentro de `metadata`), escrita
   no momento da operação. O histórico é lido por pessoas e a frase não muda se o código mudar.
3. **Nunca grava senha, token de convite nem hash**; a troca de senha vira "redefiniu a senha".
4. **Gravar não pode derrubar a operação** (já era regra do `AuditService`): falha de log é
   registrada e engolida.
5. **Quem vê:** `audit:read`, só dono e administrador. O pedido tem uma visão reduzida
   (`GET /orders/:id/activity`, sem IP nem dados brutos) para quem tem `orders:read`.
6. **A permissão nova vai por migration de dados** (`20261201100000_audit_read_permission`): o
   guard lê as permissões do banco e o seed não roda sozinho em produção.

## Cobertura

Pedido (criar, cancelar, estornar, troca/devolução) · caixa (abrir, fechar, suprimento, sangria) ·
estoque (ajuste, transferência) · produto (criar, preço/custo, excluir) · equipe (cadastrar,
convidar, alterar papel/status/senha, remover) · login.

## Consequências

- Operação nova que mexe em dinheiro, estoque ou acesso deve gravar o registro (mesmo padrão).
- Na equipe: ninguém desativa, remove ou troca o papel de si mesmo, e o papel enviado tem que ser
  da empresa do token.
- Registros anteriores a esta data não têm frase; a tela mostra "Alteração em Pedido".
