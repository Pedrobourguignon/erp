# ADR 0008 — Etiquetas de produto: modelo por categoria e impressão pelo navegador

- **Status:** aceita
- **Data:** 2026-12-05

## Contexto

O lojista precisa imprimir etiquetas de preço e de código de barras em quantidade (entrada de
mercadoria, troca de preço, loja nova), em dois tipos de impressora: **térmica de rolo** (Elgin
L42, Argox, Zebra — 1 a 3 colunas) e **comum, em folha A4/Carta** (Pimaco e equivalentes).
Lojas diferentes etiquetam diferente: roupa leva tamanho, joia usa etiqueta pequena de 3 colunas,
gôndola destaca o preço.

Olhamos como outros fazem. O **Omie** tem dois layouts fixos com campos liga/desliga, PDF em
blocos fixos de 95 × 50 mm e ZPL para Zebra. O **Odoo** nativo tem layouts fixos e uma etiqueta
por produto, e os módulos pagos (Label Builder) trazem editor visual em mm, quantidade por linha,
"pular etiquetas" da folha e ZPL. O **Bling** tem modelos personalizados por tipo de documento.
Nenhum que encontramos escolhe o modelo pela **categoria** do produto, nem sugere a quantidade
pelo **estoque**.

## Decisão

1. **Modelo de etiqueta** (`LabelTemplate`) = papel + grade + desenho, tudo em mm. Folha e rolo
   são o mesmo modelo: o rolo é uma "folha" de uma linha, da altura da etiqueta, e a largura do
   papel é calculada (etiquetas + espaços + margens). O desenho é uma lista de elementos (texto
   com `{{variáveis}}`, código de barras, QR, linha, caixa) validada por
   `labelTemplateSchema` de `@erp/validators` — o mesmo schema na tela e na API.
2. **Qual modelo cada produto usa**: o da sua categoria (ou da categoria-pai mais próxima), senão
   o da marca, senão o **padrão** da empresa. Uma categoria/marca tem no máximo um modelo (índice
   único); vincular a outro modelo move o vínculo. No lote, o lojista pode forçar um modelo para
   todos ou para uma linha.
3. **Impressão pelo navegador, gerada no cliente.** A API devolve as linhas (`POST /labels/items`
   — variações expandidas, estoque do depósito, modelo resolvido) e a tela monta as páginas em
   HTML/CSS com um `@page` nomeado por modelo, no tamanho exato do papel. O código de barras é
   SVG gerado no navegador (`bwip-js`): EAN-13/EAN-8 quando o código é válido, Code 128 no resto,
   nada para texto fora do ASCII. Imprime pelo driver da impressora — qualquer marca, sem instalar
   nada.
4. **Calibração fica no computador**, não no modelo: o deslocamento X/Y (cada impressora puxa o
   papel um pouco diferente) é guardado no navegador, por modelo. No rolo, **"Calibrar
   impressora"** imprime uma régua contada da borda do papel (sem o ajuste atual) e pergunta que
   número caiu nas bordas das etiquetas; a conta é do sistema (`lib/label-calibration.ts`).
   O espaço entre colunas errado é defeito do **modelo**, não do computador: a tela oferece
   corrigi-lo (`labels:manage`), compensando na margem para manter a largura do papel que já
   está no driver.
5. Permissões: `labels:read`, `labels:print` (vendedor tem) e `labels:manage` (gerente,
   estoquista). Pôr na fila, trazer da fila e as origens abaixo pedem `labels:print`.
6. **Origens do lote além da escolha à mão** (`POST /labels/suggestions`), todas "desde um dia"
   no fuso da loja:
   - **Entrada no estoque**: as movimentações `ENTRY` (compra por NF-e, ajuste, estoque
     inicial) somadas por produto/variação — uma etiqueta por unidade que entrou. Com um
     depósito, conta o que chegou nele, transferências incluídas. Lê as movimentações e não
     a nota porque a entrada manual também precisa de etiqueta e a nota ainda não tem tela.
   - **Preço alterado**: o histórico de preço que `ProductsService.update` grava no
     `AuditLog`. O preço promocional passou a entrar nesse histórico; o custo não conta (não
     vai para a etiqueta). Preço de variação e importação por planilha não gravam histórico e
     ficam de fora.
7. **Fila de impressão** (`label_queue_items`) é **da empresa**, no servidor: o caixa ou o
   estoquista põe pela lista ou pela ficha do produto, quem cuida das etiquetas imprime tudo
   de uma vez. A mesma linha soma a quantidade. A fila só esvazia quando o usuário confirma
   que as etiquetas saíram — o navegador não sabe se a impressão deu certo. Limite de 500
   linhas, o mesmo de uma impressão.
8. **ZPL para rolo térmico**, gerado no navegador a partir do mesmo plano de páginas
   (`lib/label-zpl.ts`), em 203 ou 300 dpi, baixado como arquivo. A impressora desenha o texto
   com a fonte dela e o código de barras com o codificador dela (`^BE`/`^B8`/`^BC`/`^BQ`).
   Folha A4 continua só pelo navegador.
9. **Preço parcelado** (`{{parcelado}}`, `{{parcelas}}`, `{{parcela}}`) é configuração do
   **modelo**: em até quantas vezes (padrão 3, 1 = não mostra) e a parcela mínima em centavos.
   A parcela mínima reduz o número de vezes; abaixo de 2 parcelas o texto não sai. A parcela é
   o preço da etiqueta (o promocional, se houver) dividido e arredondado ao centavo — a venda
   divide o total exato. Não vem da maquininha: o máximo dela é o que a operadora permite, e o
   "3x sem juros" da etiqueta é decisão de vitrine da loja.
10. Um texto cujas variáveis vieram **todas vazias** não sai, mesmo com palavras fixas:
   "De {{precoDe}}" sem promoção e "ou {{parcelado}}" sem parcelas não deixam "De"/"ou" soltos.

## Consequências

- Zero infraestrutura nova: sem fila nem geração de PDF no servidor. O limite é o navegador —
  500 produtos por busca e 5.000 etiquetas por impressão.
- A impressão depende do diálogo do navegador: margens "Nenhuma", escala 100%, sem cabeçalho e
  rodapé. A pré-visualização avisa.
- O ZPL sai como **arquivo** que o lojista envia pelo utilitário da impressora; o navegador
  não fala com a impressora. Enviar direto (QZ Tray ou agente local, ver
  `lib/print-window.ts`) só com o gatilho de alguém imprimir ZPL todo dia. No ZPL não há
  negrito nem itálico (fonte da impressora) e o riscado do "preço de" é uma linha estimada
  pelo tamanho do texto. EPL não foi feito: as térmicas comuns no Brasil emulam ZPL.
