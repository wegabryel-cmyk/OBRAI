# CLAUDE.md — Instruções permanentes do projeto Obraí

> Leia este arquivo e o `PROGRESS.md` antes de qualquer trabalho. Atualize `PROGRESS.md` e `CHANGELOG.md` ao final de cada fase.
> O prompt mestre do produto está em `docs/PROMPT_MESTRE.md` (fonte de requisitos).

@AGENTS.md

## Produto
- SaaS brasileiro de gestão de obras para **donos de obra** (não para construtoras). Slogan: "Você constrói. A gente organiza."
- Linguagem simples, sem jargão técnico. Interface 100% em português do Brasil. Mobile-first.
- Público com pouca familiaridade com tecnologia: rótulos claros, estados vazios úteis, mensagens de erro acionáveis.

## Stack (versões fixadas no `pnpm-lock.yaml`)
- Next.js 16 (App Router, `src/proxy.ts` no lugar de middleware), React 19, TypeScript strict, Tailwind CSS 4.
- Componentes no padrão shadcn/ui escritos no repositório (`src/components/ui`) usando `radix-ui` — o registry do shadcn não estava acessível; ver `docs/DECISIONS.md`.
- Supabase (Postgres 17, Auth, Storage, RLS). Supabase local via Docker (`pnpm db:start`).
- Zod 4, React Hook Form, Recharts, Lucide, next-themes, sonner.
- Testes: Vitest (unit + banco), Playwright (e2e).
- **Next.js 16 tem APIs diferentes do que você conhece.** Consulte `node_modules/next/dist/docs/` antes de usar APIs do framework.

## Arquitetura (monólito modular)
- `src/domains/<domínio>/` — regras de negócio, schemas Zod, serviços e Server Actions. **Nada de regra de negócio complexa em componentes React.**
- `src/domains/*/service.ts` — camada de serviço compartilhada por web, assistente de IA e WhatsApp. Recebe sempre um cliente Supabase **com a sessão do usuário** (RLS aplicado).
- `src/lib/supabase/admin.ts` — cliente com chave secreta, **somente** para webhooks autenticados e jobs; sempre filtrar por workspace explicitamente.
- `src/lib/auth/dal.ts` — Data Access Layer: `requireUser`, `requireWorkspace`. Toda página/ação autenticada começa por ele.
- `src/app/(app)` — área autenticada; `(auth)` — login/cadastro; `(legal)` — termos/privacidade.

## Regras invioláveis
1. **Multitenancy**: toda tabela privada tem `workspace_id` e RLS. Nunca confie no `workspace_id` vindo do cliente; o workspace ativo vem do cookie `obrai_ws` e é revalidado contra a associação do usuário.
2. **Dinheiro**: sempre `bigint` em centavos no banco e `number` inteiro em TS. Nunca `parseFloat`/float. Use `src/domains/money/money.ts`.
3. **Financeiro**: `financial_entries` = obrigação; `entry_payments` = dinheiro que saiu/entrou. Pago e comprometido são separados. Aportes/transferências/reembolsos não são despesas. Lançamentos não são apagados: são cancelados (sem pagamentos) ou estornados (com pagamentos). Ver `DATABASE.md`.
4. **Orçamento aprovado** só muda via RPC `revise_budget`/`transfer_stage_budget` (gera versão em `budget_revisions`).
5. **Limites de plano** são dados (`plans.limits`), aplicados no banco (triggers) e verificados no servidor. Nunca apenas na interface.
6. Toda mudança de schema = nova migration em `supabase/migrations/` (nunca editar migration já aplicada em produção). Depois: `pnpm db:types` e testes de RLS em `tests/db/`.
7. Não registrar segredos/dados pessoais em logs (`src/lib/logger.ts` mascara chaves sensíveis).
8. Não afirmar que uma integração externa funciona sem testá-la com o serviço real.
9. Sem botões sem função; recursos futuros aparecem como "em breve", não clicáveis.

## Pedir autorização ao responsável antes de
Operações destrutivas, excluir bancos, migrations destrutivas em produção, contratar serviços pagos, publicar em produção, enviar mensagens reais a clientes, ações irreversíveis.

## Comandos
```bash
pnpm install
pnpm db:start            # Supabase local (Docker). Em ambientes sem ghcr.io: SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io pnpm db:start
pnpm db:reset            # recria o banco local aplicando as migrations
pnpm dev                 # http://localhost:3000  (e-mails locais em http://localhost:54324)
pnpm check               # typecheck + lint + unit + db + build
pnpm build && pnpm test:e2e   # e2e (PW_CHROME_PATH=/usr/bin/google-chrome se o download do Playwright for bloqueado)
```

## Convenções
- Rotas em português (`/obras`, `/financeiro`, `/mais`). Código (variáveis, tabelas) em inglês; textos de UI em português.
- Server Actions retornam `ActionResult` (`src/lib/action-result.ts`) e traduzem erros do banco com `friendlyDbError`.
- Componentes acessíveis: rótulos em todos os campos, `aria-*` em controles customizados, foco visível, alvo de toque ≥ 40px.
- Commits pequenos e descritivos, em português ou inglês, um por fase/assunto.
