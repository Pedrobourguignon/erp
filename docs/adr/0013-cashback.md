# ADR 0013 — Cashback como módulo contratado

- **Status:** aceito
- **Data:** 16/12/2026

## Contexto

O lojista quer dar ao cliente um crédito na compra para ele voltar e usar na próxima. Nem toda
empresa contrata isso, e a que não contrata não deve notar diferença no sistema.

## Decisão

1. **Módulo contratado** (`cashback` em `Tenant.modules`), ligado pelo terminal
   (`npm run tenant:modules -w @erp/api`). Sem ele: menu e campos não aparecem, as telas respondem
   "página não encontrada", a API responde 403 e nenhuma venda gera ou usa crédito. Desfazer uma
   venda antiga que usou cashback continua devolvendo o crédito.
2. **O resgate é abatimento no total da venda**, gravado em `Order.cashbackRedeemed`, separado do
   desconto. Não existe resgate em dinheiro. O **mínimo a pagar** é obrigatório e maior que zero,
   conta só os produtos (sem frete) e impede a venda de sair de graça. Há um limite opcional em %.
   Valor acima do permitido é **recusado**, nunca ajustado.
3. **O crédito só fica disponível depois do prazo de devolução**, contado da venda no balcão e da
   entrega no pedido. Prazo de N dias libera no dia N+1; prazo 0 libera na hora. A validade conta
   da liberação até o fim do último dia, no fuso de São Paulo. Não há tarefa agendada: o saldo é
   calculado pelas datas do crédito.
4. **Só venda da loja gera** (balcão, ou pedido manual ao ser entregue), com cliente, módulo e
   regras ligadas, criada depois da ativação. A base é subtotal − desconto − cashback usado, sem
   frete. Mudar as regras não altera crédito já dado. Desligar a geração mantém o saldo utilizável.
5. **Estorno, cancelamento e devolução:** o cashback usado volta ao saldo com a validade original;
   o ganho na compra é cancelado no que ainda não foi gasto, sem saldo negativo. Devolver ou trocar
   um item ajusta os dois na proporção. O crédito de uma compra já desfeita não volta.
6. **Tudo na transação da venda.** O gasto é um `updateMany` condicionado ao valor lido, e quem
   muda um pedido já carregado precisa primeiro tomá-lo (`claimOrder`). Quem chega depois recebe
   409 em vez de repetir o efeito. Gasta-se primeiro o que vence antes.
7. **Permissões:** `cashback:read`, `cashback:redeem` (quem vende) e `cashback:manage` (só
   proprietário e administrador). Rota que mostra dados de cliente exige também `customers:read`.

## Consequências

- O extrato (`cashback_movements`) sempre fecha com o saldo do crédito. Vencimento não gera
  movimento: a linha do ganho informa quanto venceu sem uso.
- A nota fiscal precisa tratar `cashbackRedeemed` como abatimento quando esta branch for juntada
  com o módulo Fiscal.
- `claimOrder` vale para toda empresa: dois estornos, cancelamentos, devoluções ou mudanças de
  situação simultâneos do mesmo pedido não passam mais os dois.
- Fora desta versão: aviso de vencimento, % por produto ou categoria e uso na Vitrinada.
