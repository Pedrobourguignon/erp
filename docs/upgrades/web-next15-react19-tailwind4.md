# Upgrade do web: Next 15, React 19 e Tailwind 4

Passo 1 do roteiro do HubScale (`ARQUITETURA.md` §18): alinhar as versões do ERP com as da
Vitrinada antes de juntar os dois no repositório único. A API já foi alinhada
(`chore/nest11-prisma6`, Nest 11 e Prisma 6). Este documento cobre o front (`apps/web`).

Feito em duas branches, para o Next 15 poder entrar sem esperar a revisão visual do Tailwind:

| Etapa | Branch | Base |
|---|---|---|
| A. Next 14 → 15.5 e React 18 → 19.1 | `chore/web-next15-react19` | `main` (749fa29) |
| B. Tailwind 3 → 4 | `chore/web-tailwind4` | etapa A |

## Etapa A: Next 15 e React 19

### O que mudou

- `next` 15.5.28, `react` e `react-dom` 19.1.0, `eslint-config-next` 15.5.28, `@types/react` e
  `@types/react-dom` 19. Versões **exatas** iguais às do `minicatalogo/apps/web`, para o monorepo
  ter uma versão só de cada dependência.
- `next.config.js`: `images.domains` (obsoleto no 15) virou `images.remotePatterns` com os mesmos
  hosts, sem protocolo nem porta (aceita qualquer um, como antes).
- `next-env.d.ts` regenerado pelo Next 15.
- Lockfile com **uma cópia só do React** na raiz. O `npm install` deixou o React 18 em
  `node_modules/` e o 19 em `apps/web/node_modules/`; o Radix, que fica na raiz, carregaria o 18
  e quebraria os hooks em tempo de execução. Mesmo problema de posicionamento do upgrade da API.

### O que não precisou mudar

- O app quase não usa as APIs que o Next 15 tornou assíncronas: 33 das 36 páginas são client
  components e as rotas dinâmicas leem `useParams()`. Não há `cookies()`, `headers()`, route
  handlers nem middleware. O codemod `next-async-request-api` não alterou nenhum arquivo.
- O cache de `fetch` que deixou de ser padrão no 15 não afeta o ERP: as chamadas à API são do
  axios, no navegador, via React Query.
- Todas as bibliotecas do web já aceitavam React 19 nas versões instaladas (Radix, React Query,
  react-hook-form, recharts, lucide-react, next-themes, zustand, Testing Library).

### Decisões

- **Codemod de tipos do React 19 descartado.** O `types-react-codemod preset-19` só trocou
  `React.ReactElement` por `React.ReactElement<any>` em 7 arquivos de teste, o que somava 7
  violações de `no-explicit-any`. Sem ele o typecheck dá o mesmo resultado, então ficou de fora.
- **ESLint continua no 8.** `next lint` funciona no 15.5, mas está obsoleto e sai no Next 16. A
  Vitrinada já usa ESLint 9 com `eslint` direto; migrar a configuração é uma tarefa à parte.

### Verificação (comparada com a `main`)

| | `main` (Next 14) | Etapa A (Next 15) |
|---|---|---|
| `npm ci` limpo, `npm ls` sem inválido/faltando | ok | ok |
| Typecheck (`tsc --noEmit`) | 121 erros, todos em `*.test.ts(x)`; 0 fora | igual: 121, 0 fora |
| Lint (`next lint`) | 148 problemas | 148 |
| Vitest | 1233/1233 | 1233/1233 |
| `next build` | ok, 87,5 kB de JS compartilhado | ok, 103 kB (React 19 + Next 15) |
| E2E (Playwright, contra `next start`, sem o TZ-01) | — | 205/206 |

A única falha do e2e foi o **ER-07** ("a paginação troca as linhas"), que passou 3 de 3 vezes
sozinho. O teste compara o texto da primeira linha antes e depois de paginar, e a suíte faz
vários logins no mesmo minuto: a primeira linha da página 2 pode ter exatamente o mesmo texto
("… Administrador Entrou no sistema"). Fragilidade do teste, que já existia.

O e2e rodou contra a API da própria branch e um banco descartável (`erp_web_next15`) clonado do
banco de desenvolvimento e alinhado ao schema da `main`. O **TZ-01 ficou de fora** porque grava
direto no banco `erp` (nome fixo no teste), o que alteraria o banco de desenvolvimento.

### No merge

- **Vercel:** nada a mudar. O Next 15 roda no Node 18.18+ e a Vercel usa o Node 22 por padrão.
  Nenhuma variável de ambiente nova.
- `next start` avisa que não combina com `output: "standalone"`. O aviso já existia no Next 14 e é
  o mesmo comando do CI.

## Etapa B: Tailwind 4

### O que mudou

- `tailwindcss` e `@tailwindcss/postcss` em `^4` (mesma faixa da Vitrinada), com o lockfile na
  **4.3.3**, a mesma versão resolvida no `minicatalogo`. A 4.3.5 traz um `magic-string` só ESM que
  não carrega em Node < 22.12 (o `next build` e o vitest quebravam na máquina de desenvolvimento,
  que está no Node 22.11).
- `tailwind.config.ts` apagado: tema, cores, raios, fontes e animações foram para o `@theme` do
  `app/globals.css`. PostCSS com `@tailwindcss/postcss`; o `autoprefixer` saiu (o 4 já faz).
- Classes renomeadas pela ferramenta oficial (`@tailwindcss/upgrade`) em 47 arquivos, todas
  equivalentes: `shadow-sm` → `shadow-xs`, `shadow` → `shadow-sm`, `outline-none` →
  `outline-hidden`, `break-words` → `wrap-break-word`, `backdrop-blur-sm` → `backdrop-blur-xs`,
  `data-[disabled]:` → `data-disabled:`, `aria-[invalid=true]:` → `aria-invalid:`,
  `bg-white/[0.06]` → `bg-white/6`, `z-[100]` → `z-100`.
- `apps/web/CLAUDE.md`: a regra de texto longo agora cita `wrap-break-word`.

### O que a ferramenta errou e foi corrigido à mão

- **Variante `"outline"` virou `"outline-solid"`** em 7 lugares (`data-table`, `filter-panel`,
  `order-status-actions` e o teste dele). Ali `"outline"` é o nome da variante do Button/Badge, não
  uma classe; o typecheck acusou e foi revertido.
- **O plugin `tailwindcss-animate` não foi carregado.** Ele gera `animate-in`, `fade-in-0`,
  `zoom-in-95`… que animam diálogos, menus e toasts do Radix. Voltou com `@plugin`.
- **`--font-sans` apontava para si mesmo** (`--font-sans: var(--font-sans), …`). Funcionava só
  porque o `next/font` redefinia a variável no `<body>`. O `next/font` agora usa `--font-jakarta`
  e o tema aponta para ela.

### Compatibilidade com o visual do Tailwind 3

O guia oficial lista mudanças de padrão que a ferramenta não migra. Ficaram no `globals.css`:

- Botão com cursor de mão e placeholder cinza-400, como no 3.
- **`space-y-*` / `space-x-*` com a semântica do 3.** No 4 a margem vai embaixo do item anterior;
  no padrão rótulo + campo (139 lugares) o `<label>` é inline, a margem deixava de valer e o campo
  subia 4 px em todo formulário e filtro. Um `label { display: block }` não resolve: o rótulo
  perde a altura de linha herdada e sobe 6 px. A solução foi zerar a margem do 4 (com a mesma
  especificidade zero dela, para um `mb-*` no filho continuar valendo) e devolver a do 3 com o
  seletor de antes. Vale para os valores usados hoje (`space-y-0`, `0.5`, `1`, `1.5`, `2`, `3`, `4`,
  `5`, `6`, `8` e `sm:space-x-2`); um valor novo precisa entrar na lista. Para remover no futuro:
  trocar por `flex flex-col gap-*`, como o Tailwind recomenda.

### Decisões

- **Branch separada** (`chore/web-tailwind4`): o Tailwind mexe em todas as telas e o Next 15 não
  precisa esperar a revisão visual.
- **Paleta padrão do Tailwind 4 mantida.** As cores de nome (`amber-*`, `emerald-*`, `red-*`,
  `sky-*`…; 131 classes, 353 usos) agora são `oklch` e ficaram um pouco mais vivas. As cores do
  tema do ERP (`--primary`, `--muted-foreground` etc., em `hsl`) não mudaram. É a mesma paleta da
  Vitrinada. Se quiser o tom exato do 3, dá para fixar os valores antigos dessas cores no `@theme`.

### Verificação

| | Etapa A | Etapa B |
|---|---|---|
| `npm ci` limpo, `npm ls` sem inválido/faltando | ok | ok |
| Typecheck | 121 (0 fora de testes) | 121 (0 fora de testes) |
| Lint | 148 | 148 |
| Vitest | 1233/1233 | 1233/1233 |
| `next build` | ok | ok |
| E2E (sem o TZ-01) | 205/206 | 205/206 |

- A única falha do e2e foi de novo o **ER-07** (fragilidade descrita na etapa A; 3/3 sozinho).
- O **TROCA-06** (contraste do diálogo no modo escuro) foi ajustado: o teste lia a cor como RGB, e
  no 4 o `getComputedStyle` devolve `oklch(…)`. Agora o navegador converte a cor antes da conta.
  A exigência de contraste (≥ 4,5:1) não mudou; o valor real é ~8,7:1.
- **Comparação de capturas** (12 telas, claro e escuro, 1366×900) entre a etapa A e a B: 20 de 24
  idênticas (0,00–0,01%). As outras 4 diferem até 0,6% dos pixels, só no tom das cores da paleta
  (valores de receita/despesa, borda do aviso âmbar); nenhuma diferença de layout.
- Imagem Docker do web (`apps/web/Dockerfile`, só usada no `docker-compose` local): **não
  compila, e já não compilava na `main`**. Os pacotes `@erp/*` apontam o `main` para
  `./dist/index.js` e o Dockerfile do web não roda o build deles (o da API roda), então o
  `next build` dentro da imagem não acha `@erp/validators`. Reproduzido fora do Docker apagando o
  `dist/` dos pacotes. A Vercel não é afetada (o build passa pelo turbo, que compila os pacotes).

### No merge

- **Vercel:** nada a mudar. Mesmo comando de build, nenhuma variável nova.
- **Ambiente local:** se o lockfile um dia resolver o Tailwind 4.3.5 ou mais novo, o Node local
  precisa ser 22.12+ (ou 20.19+). Vercel e Docker (`node:20-alpine`, última 20.x) já atendem.

## Pendências para o usuário

- **Revisão visual do Tailwind 4** nas telas que a captura não cobre (diálogos, formulários de
  cadastro, balcão com itens, impressão de etiquetas e recibo).
- **Paleta:** manter o tom do Tailwind 4 (atual) ou fixar o do 3.
- **Dockerfile do web** precisa compilar os pacotes `@erp/*` antes do `next build`, como o da
  API faz (`npm run build -w @erp/shared-types -w @erp/constants -w @erp/validators`). Defeito
  anterior a este trabalho; não corrigido aqui.

- **TZ-01 grava no banco `erp` fixo** (`e2e/financeiro-data-noite.spec.ts`). Deveria usar o banco
  da API em teste. O banco `erp` tem 10 movimentações com data alterada por rodadas antigas
  (PED-000077 a PED-000358).
- **ER-07 compara texto de linha**, que pode se repetir. Deveria comparar um id ou a página atual.
- **Região `gru1` na Vercel** (`ARQUITETURA.md` §12) não está no repositório. Não foi adicionada
  porque muda onde o app publica.
- **ESLint 9 e fim do `next lint`**, antes do Next 16.
