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

## Pendências para o usuário

- **TZ-01 grava no banco `erp` fixo** (`e2e/financeiro-data-noite.spec.ts`). Deveria usar o banco
  da API em teste. O banco `erp` tem 10 movimentações com data alterada por rodadas antigas
  (PED-000077 a PED-000358).
- **ER-07 compara texto de linha**, que pode se repetir. Deveria comparar um id ou a página atual.
- **Região `gru1` na Vercel** (`ARQUITETURA.md` §12) não está no repositório. Não foi adicionada
  porque muda onde o app publica.
- **ESLint 9 e fim do `next lint`**, antes do Next 16.
