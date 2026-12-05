# ADR 0009 — Código de barras interno da loja

- **Status:** aceito
- **Data:** 05/12/2026

## Contexto

Muito produto do varejo de moda e acessórios chega sem código de fábrica (bijuteria, peça de
confecção própria, revenda a granel). Sem código, o leitor do balcão não acha o produto e a
etiqueta sai sem barras. O cadastro só aceitava código digitado.

## Decisão

1. O sistema gera **EAN-13 com prefixo `20`**: `20` + sequência de 10 dígitos + verificador
   (`internalEan13` em `@erp/validators`). A faixa 20–29 é reservada pela GS1 para uso interno,
   então nunca coincide com um código de fabricante.
2. A **sequência é por empresa** (`internal_barcode_sequences`) e só avança. Um código reservado e
   não salvo (botão "Gerar" e o cadastro cancelado) é pulado, nunca reaproveitado. Um código da
   sequência que alguém já tinha digitado à mão também é pulado — vale a regra de um código, um
   produto (`assertBarcodesFree`).
3. Dois caminhos, ambos com `products:update`:
   - **"Gerar"** ao lado do campo EAN no cadastro e na edição (`POST /products/barcodes/next`):
     só preenche o campo; o código é gravado quando o produto é salvo.
   - **Em massa** na lista de produtos (`POST /products/barcodes/fill`, até 500): dá código a cada
     produto sem código e, num produto com grade, a cada variação ativa sem código. **Nunca
     substitui um código existente.**
4. O código interno vale **dentro da loja** (leitor, etiqueta). Na NF-e o campo de GTIN só aceita
   código registrado na GS1: o módulo fiscal deve enviar `SEM GTIN` quando `isInternalBarcode(ean)`.

## Consequências

- A etiqueta e o leitor passam a funcionar para todo produto, sem o lojista comprar faixa GS1.
- Quem depois registrar o produto na GS1 troca o código no cadastro; o antigo deixa de ler.
- Lacuna conhecida: o formulário de produto não edita variações, então variação só ganha código
  pela ação em massa.
