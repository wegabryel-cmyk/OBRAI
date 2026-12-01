# Obraí

**Você constrói. A gente organiza.**

SaaS de gestão inteligente de obras para quem está à frente da própria construção ou reforma: gastos, orçamento por etapa, contas a pagar, equipe e, em breve, assistente pelo WhatsApp.

## Status
Fases 0 e 1 concluídas, com parte da Fase 2 (financeiro básico) adiantada. Detalhes em [PROGRESS.md](PROGRESS.md) e [ROADMAP.md](ROADMAP.md).
**Não está pronto para produção** — ver bloqueadores em `PROGRESS.md`.

## Rodando localmente
Pré-requisitos: Node 22+, pnpm 10, Docker.

```bash
pnpm install
cp .env.example .env.local          # preencha com os valores do passo abaixo
pnpm db:start                       # sobe Supabase local e imprime URL/chaves
pnpm db:reset                       # aplica as migrations
pnpm dev                            # http://localhost:3000
```
E-mails de confirmação (ambiente local) chegam no Mailpit: http://localhost:54324.

## Qualidade
```bash
pnpm check        # typecheck + lint + testes unitários + testes de banco (RLS) + build
pnpm test:e2e     # Playwright (requer build e Supabase local)
```

## Documentação
| Arquivo | Conteúdo |
|---|---|
| [CLAUDE.md](CLAUDE.md) | Regras permanentes do projeto |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Arquitetura e domínios |
| [DATABASE.md](DATABASE.md) | Modelo de dados, RLS e regras financeiras |
| [SECURITY.md](SECURITY.md) | Segurança e LGPD |
| [TESTING.md](TESTING.md) | Estratégia e resultados de testes |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Publicação, backup e recuperação |
| [docs/METRICS.md](docs/METRICS.md) | Fórmulas dos indicadores |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Registro de decisões técnicas |
| [docs/WHATSAPP_INTEGRATION.md](docs/WHATSAPP_INTEGRATION.md), [docs/AI_ASSISTANT.md](docs/AI_ASSISTANT.md), [docs/BILLING.md](docs/BILLING.md), [docs/PRIVACY.md](docs/PRIVACY.md) | Integrações e privacidade |
